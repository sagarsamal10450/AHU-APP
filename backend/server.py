from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import random
import asyncio
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta, timezone
import jwt
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get("JWT_SECRET", "aadtech-smart-ahu-secret-2026")
JWT_ALGO = "HS256"
JWT_EXPIRY_HOURS = 24

# Twilio config (optional - WhatsApp notifications will gracefully degrade to logging if not set)
TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_WHATSAPP_FROM = os.environ.get("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")

app = FastAPI(title="AAD TECH Smart AHU API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

logger = logging.getLogger("aadtech")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s - %(message)s")


# ---------- Models ----------
class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class User(BaseModel):
    id: str
    username: str
    name: str
    role: str
    email: Optional[str] = None


class AHU(BaseModel):
    id: str
    name: str
    location: str
    floor: str
    building: str
    status: str  # running | warning | critical | stopped
    supply_air_temp: float
    return_air_temp: float
    humidity: float
    static_pressure: float
    diff_pressure: float
    air_flow: float
    fan_speed: float
    fan_rpm: int
    power: float
    energy_today: float
    co2: float
    pm25: float
    x: float  # 0-1 position on floor map
    y: float


class ECFan(BaseModel):
    id: str
    linked_ahu: str
    status: str  # running | warning | critical
    fan_speed_pct: float
    rpm: int
    power: float
    current: float
    voltage: float
    temperature: float
    vibration_x: float
    vibration_y: float
    vibration_z: float
    alarm_message: str


class Alarm(BaseModel):
    id: str
    asset_id: str
    asset_type: str  # ahu | fan
    severity: str  # critical | major | minor | warning
    title: str
    message: str
    parameter: str
    threshold: Optional[str] = None
    timestamp: str
    acknowledged: bool = False


class Settings(BaseModel):
    whatsapp_enabled: bool = True
    whatsapp_phone: str = "+919876543210"
    push_enabled: bool = True
    auto_refresh_seconds: int = 10
    temp_unit: str = "celsius"


class WhatsAppSendRequest(BaseModel):
    phone: str
    alarm_id: str


# ---------- Auth helpers ----------
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_token(user_id: str, username: str) -> str:
    payload = {
        "sub": user_id,
        "username": username,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> Dict:
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
        user_id = payload.get("sub")
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---------- Seed data ----------
async def seed_data():
    # Users
    if await db.users.count_documents({}) == 0:
        admin_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": admin_id,
            "username": "admin",
            "password_hash": hash_password("admin123"),
            "name": "Admin User",
            "role": "Administrator",
            "email": "admin@aadtech.com",
        })
        logger.info("Seeded admin user (admin / admin123)")

    # AHUs
    if await db.ahus.count_documents({}) == 0:
        ahus = []
        statuses = ["running", "running", "running", "warning", "running", "running", "critical", "running"]
        locations = ["Production Area", "Production Area", "Packing Area", "Assembly Area",
                     "Utility Area", "Assembly Area", "Maintenance Area", "Quality Area"]
        positions = [(0.15, 0.25), (0.45, 0.20), (0.80, 0.22), (0.65, 0.45),
                     (0.18, 0.62), (0.50, 0.70), (0.28, 0.78), (0.78, 0.72)]
        for i in range(8):
            st = statuses[i]
            ahus.append({
                "id": f"AHU-{str(i+1).zfill(2)}",
                "name": f"AHU-{str(i+1).zfill(2)}",
                "location": locations[i],
                "floor": "Floor 1",
                "building": "Manufacturing Block A",
                "status": st,
                "supply_air_temp": round(random.uniform(17, 20), 1),
                "return_air_temp": round(random.uniform(23, 26), 1),
                "humidity": round(random.uniform(40, 55), 1),
                "static_pressure": random.randint(240, 270),
                "diff_pressure": random.randint(160, 200),
                "air_flow": random.randint(11000, 13500),
                "fan_speed": random.randint(70, 85) if st != "stopped" else 0,
                "fan_rpm": random.randint(1300, 1550) if st != "stopped" else 0,
                "power": round(random.uniform(2.0, 4.5), 2) if st != "stopped" else 0,
                "energy_today": round(random.uniform(80, 250), 1),
                "co2": random.randint(550, 750),
                "pm25": random.randint(12, 28),
                "x": positions[i][0],
                "y": positions[i][1],
            })
        await db.ahus.insert_many(ahus)
        logger.info(f"Seeded {len(ahus)} AHUs")

    # EC Fans
    if await db.fans.count_documents({}) == 0:
        fans = []
        configs = [
            ("running", 78, 1450, 2.85, 4.2, 415, 42, 2.1, 1.8, 2.3, "No Alarm"),
            ("warning", 72, 1320, 2.40, 3.8, 415, 48, 3.6, 2.9, 3.1, "High Vibration Y"),
            ("running", 65, 1200, 2.10, 3.1, 415, 40, 1.8, 1.2, 1.9, "No Alarm"),
            ("critical", 0, 0, 0.0, 0.0, 0, 0, 0, 0, 0, "Fan Not Running"),
            ("running", 80, 1500, 2.95, 4.5, 415, 44, 2.3, 2.0, 2.6, "No Alarm"),
            ("running", 75, 1380, 2.60, 3.9, 415, 43, 2.0, 1.6, 2.2, "No Alarm"),
        ]
        for i, c in enumerate(configs):
            fans.append({
                "id": f"EC-FAN-{str(i+1).zfill(2)}",
                "linked_ahu": f"AHU-{str(i+1).zfill(2)}",
                "status": c[0],
                "fan_speed_pct": c[1],
                "rpm": c[2],
                "power": c[3],
                "current": c[4],
                "voltage": c[5],
                "temperature": c[6],
                "vibration_x": c[7],
                "vibration_y": c[8],
                "vibration_z": c[9],
                "alarm_message": c[10],
            })
        await db.fans.insert_many(fans)
        logger.info(f"Seeded {len(fans)} EC Fans")

    # Alarms
    if await db.alarms.count_documents({}) == 0:
        now = datetime.now(timezone.utc)
        alarms = [
            {"id": str(uuid.uuid4()), "asset_id": "AHU-07", "asset_type": "ahu", "severity": "critical",
             "title": "Fan Fault Detected", "message": "AHU-07 fan is not operational. Motor overload detected.",
             "parameter": "Fan Status", "threshold": "Running", "timestamp": (now - timedelta(minutes=8)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "EC-FAN-04", "asset_type": "fan", "severity": "critical",
             "title": "Fan Not Running", "message": "EC-FAN-04 is not operational. Motor overload alarm detected.",
             "parameter": "Status", "threshold": "Running", "timestamp": (now - timedelta(minutes=12)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "AHU-04", "asset_type": "ahu", "severity": "major",
             "title": "Filter DP High", "message": "Filter differential pressure exceeded threshold. Replace filter.",
             "parameter": "Filter DP", "threshold": "250 Pa", "timestamp": (now - timedelta(minutes=18)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "AHU-02", "asset_type": "ahu", "severity": "major",
             "title": "High Static Pressure", "message": "Static pressure is high. Check filters and ducts.",
             "parameter": "Static Pressure", "threshold": "300 Pa", "timestamp": (now - timedelta(minutes=25)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "EC-FAN-02", "asset_type": "fan", "severity": "warning",
             "title": "High Vibration Y-Axis", "message": "Check mounting and alignment of EC-FAN-02.",
             "parameter": "Vibration Y", "threshold": "3.0 mm/s", "timestamp": (now - timedelta(minutes=35)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "AHU-01", "asset_type": "ahu", "severity": "minor",
             "title": "Temp Sensor Error", "message": "Supply air temperature sensor reading erratic.",
             "parameter": "Supply Air Temp", "threshold": "Sensor", "timestamp": (now - timedelta(minutes=48)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "AHU-05", "asset_type": "ahu", "severity": "minor",
             "title": "Low Air Flow", "message": "Air flow below expected range. Check dampers.",
             "parameter": "Air Flow", "threshold": "10000 CFM", "timestamp": (now - timedelta(minutes=62)).isoformat(),
             "acknowledged": False},
            {"id": str(uuid.uuid4()), "asset_id": "EC-FAN-05", "asset_type": "fan", "severity": "warning",
             "title": "Temperature High", "message": "Check fan enclosure ventilation.",
             "parameter": "Temperature", "threshold": "45 °C", "timestamp": (now - timedelta(minutes=75)).isoformat(),
             "acknowledged": False},
        ]
        await db.alarms.insert_many(alarms)
        logger.info(f"Seeded {len(alarms)} alarms")

    # Settings
    if await db.settings.count_documents({}) == 0:
        await db.settings.insert_one({
            "id": "global",
            "whatsapp_enabled": True,
            "whatsapp_phone": "+919876543210",
            "push_enabled": True,
            "auto_refresh_seconds": 10,
            "temp_unit": "celsius",
        })
        logger.info("Seeded default settings")


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"app": "AAD TECH Smart AHU", "status": "ok"}


@api_router.post("/auth/login", response_model=TokenResponse)
async def login(req: LoginRequest):
    user = await db.users.find_one({"username": req.username})
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    token = create_token(user["id"], user["username"])
    return TokenResponse(
        access_token=token,
        user={
            "id": user["id"],
            "username": user["username"],
            "name": user["name"],
            "role": user["role"],
            "email": user.get("email"),
        },
    )


@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user


@api_router.get("/dashboard/kpis")
async def dashboard_kpis(user=Depends(get_current_user)):
    ahus = await db.ahus.find({}, {"_id": 0}).to_list(1000)
    fans = await db.fans.find({}, {"_id": 0}).to_list(1000)
    alarms = await db.alarms.find({"acknowledged": False}, {"_id": 0}).to_list(1000)
    running = sum(1 for a in ahus if a["status"] == "running")
    warning = sum(1 for a in ahus if a["status"] == "warning")
    critical = sum(1 for a in ahus if a["status"] == "critical")
    total_power = round(sum(a["power"] for a in ahus), 1)
    energy_today = round(sum(a["energy_today"] for a in ahus), 0)
    avg_air_flow = int(sum(a["air_flow"] for a in ahus) / max(len(ahus), 1))
    avg_static_pressure = int(sum(a["static_pressure"] for a in ahus) / max(len(ahus), 1))
    avg_fan_rpm = int(sum(a["fan_rpm"] for a in ahus) / max(len(ahus), 1))
    avg_fan_speed = int(sum(a["fan_speed"] for a in ahus) / max(len(ahus), 1))
    avg_humidity = round(sum(a["humidity"] for a in ahus) / max(len(ahus), 1), 1)
    avg_supply = round(sum(a["supply_air_temp"] for a in ahus) / max(len(ahus), 1), 1)
    avg_return = round(sum(a["return_air_temp"] for a in ahus) / max(len(ahus), 1), 1)
    avg_dp = int(sum(a["diff_pressure"] for a in ahus) / max(len(ahus), 1))
    avg_co2 = int(sum(a["co2"] for a in ahus) / max(len(ahus), 1))
    avg_pm25 = int(sum(a["pm25"] for a in ahus) / max(len(ahus), 1))
    total_fans = len(fans)
    running_fans = sum(1 for f in fans if f["status"] == "running")
    return {
        "total_ahus": len(ahus),
        "running_ahus": running,
        "warning_ahus": warning,
        "critical_ahus": critical,
        "active_alarms": len(alarms),
        "energy_efficiency": 89,
        "avg_air_flow": avg_air_flow,
        "avg_static_pressure": avg_static_pressure,
        "avg_fan_rpm": avg_fan_rpm,
        "avg_fan_speed": avg_fan_speed,
        "avg_humidity": avg_humidity,
        "avg_supply_temp": avg_supply,
        "avg_return_temp": avg_return,
        "avg_diff_pressure": avg_dp,
        "avg_co2": avg_co2,
        "avg_pm25": avg_pm25,
        "total_power": total_power,
        "energy_today": energy_today,
        "total_fans": total_fans,
        "running_fans": running_fans,
    }


@api_router.get("/dashboard/energy-trend")
async def energy_trend(user=Depends(get_current_user)):
    # 24-hour mock series
    series = []
    base = 800
    for h in range(24):
        val = base + int(800 * abs(((h - 12) / 12)) ** 1.2) - random.randint(0, 200)
        if 6 <= h <= 10 or 13 <= h <= 18:
            val += random.randint(500, 900)
        series.append({"hour": f"{h:02d}:00", "value": max(400, val)})
    return {"series": series}


@api_router.get("/dashboard/area-dp")
async def area_dp(user=Depends(get_current_user)):
    series = []
    for h in range(0, 24, 2):
        series.append({"hour": f"{h:02d}", "value": random.randint(230, 340)})
    return {"series": series}


@api_router.get("/ahus", response_model=List[AHU])
async def list_ahus(status: Optional[str] = None, user=Depends(get_current_user)):
    q = {}
    if status and status != "all":
        q["status"] = status
    rows = await db.ahus.find(q, {"_id": 0}).to_list(1000)
    return [AHU(**r) for r in rows]


@api_router.get("/ahus/{ahu_id}", response_model=AHU)
async def get_ahu(ahu_id: str, user=Depends(get_current_user)):
    row = await db.ahus.find_one({"id": ahu_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="AHU not found")
    return AHU(**row)


@api_router.get("/ahus/{ahu_id}/trend")
async def ahu_trend(ahu_id: str, user=Depends(get_current_user)):
    rpm_series = [{"x": f"{h:02d}", "value": 1450 + random.randint(-80, 80)} for h in range(0, 24)]
    temp_series = [{"x": f"{h:02d}", "value": 42 + random.randint(-3, 3)} for h in range(0, 24)]
    power_series = [{"x": f"{h:02d}", "value": round(2.85 + random.uniform(-0.4, 0.4), 2)} for h in range(0, 24)]
    return {"rpm": rpm_series, "temperature": temp_series, "power": power_series}


@api_router.get("/fans", response_model=List[ECFan])
async def list_fans(user=Depends(get_current_user)):
    rows = await db.fans.find({}, {"_id": 0}).to_list(1000)
    return [ECFan(**r) for r in rows]


@api_router.get("/fans/kpis")
async def fan_kpis(user=Depends(get_current_user)):
    fans = await db.fans.find({}, {"_id": 0}).to_list(1000)
    total = len(fans)
    running = sum(1 for f in fans if f["status"] == "running")
    warning = sum(1 for f in fans if f["status"] == "warning")
    critical = sum(1 for f in fans if f["status"] == "critical")
    total_power = round(sum(f["power"] for f in fans), 1)
    return {
        "total": total,
        "running": running,
        "warning": warning,
        "critical": critical,
        "total_power": total_power,
        "energy_today": 412,
    }


@api_router.get("/alarms", response_model=List[Alarm])
async def list_alarms(severity: Optional[str] = None, user=Depends(get_current_user)):
    q = {}
    if severity and severity != "all":
        q["severity"] = severity
    rows = await db.alarms.find(q, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return [Alarm(**r) for r in rows]


@api_router.post("/alarms/{alarm_id}/acknowledge")
async def acknowledge_alarm(alarm_id: str, user=Depends(get_current_user)):
    res = await db.alarms.update_one({"id": alarm_id}, {"$set": {"acknowledged": True}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Alarm not found")
    return {"ok": True}


@api_router.post("/alarms/{alarm_id}/whatsapp")
async def send_whatsapp_alarm(alarm_id: str, req: WhatsAppSendRequest, user=Depends(get_current_user)):
    alarm = await db.alarms.find_one({"id": alarm_id}, {"_id": 0})
    if not alarm:
        raise HTTPException(status_code=404, detail="Alarm not found")
    body = (
        f"🚨 *AAD TECH Smart AHU Alert*\n\n"
        f"Severity: *{alarm['severity'].upper()}*\n"
        f"Asset: {alarm['asset_id']}\n"
        f"Title: {alarm['title']}\n"
        f"Parameter: {alarm['parameter']}\n"
        f"Threshold: {alarm.get('threshold', '-')}\n"
        f"Time: {alarm['timestamp']}\n\n"
        f"Detail: {alarm['message']}"
    )
    delivery_status = "logged"
    detail = "WhatsApp credentials not configured. Message logged."
    if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN:
        try:
            from twilio.rest import Client as TwClient
            twc = TwClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
            msg = twc.messages.create(
                from_=TWILIO_WHATSAPP_FROM,
                to=f"whatsapp:{req.phone}",
                body=body,
            )
            delivery_status = "sent"
            detail = f"Twilio SID: {msg.sid}"
        except Exception as e:
            delivery_status = "failed"
            detail = str(e)
    logger.info(f"WhatsApp alarm send → phone={req.phone} status={delivery_status} alarm={alarm_id}")
    await db.whatsapp_log.insert_one({
        "id": str(uuid.uuid4()),
        "alarm_id": alarm_id,
        "phone": req.phone,
        "status": delivery_status,
        "detail": detail,
        "body": body,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"status": delivery_status, "detail": detail, "body": body}


@api_router.get("/settings", response_model=Settings)
async def get_settings(user=Depends(get_current_user)):
    s = await db.settings.find_one({"id": "global"}, {"_id": 0, "id": 0})
    if not s:
        s = {"whatsapp_enabled": True, "whatsapp_phone": "+919876543210",
             "push_enabled": True, "auto_refresh_seconds": 10, "temp_unit": "celsius"}
    return Settings(**s)


@api_router.put("/settings", response_model=Settings)
async def update_settings(payload: Settings, user=Depends(get_current_user)):
    await db.settings.update_one({"id": "global"}, {"$set": payload.model_dump()}, upsert=True)
    return payload


@api_router.get("/reports/ec-fan-performance")
async def report_ec_fan(user=Depends(get_current_user)):
    rows = []
    fans = await db.fans.find({}, {"_id": 0}).to_list(1000)
    for f in fans:
        for d in range(3):
            day = (datetime.now() - timedelta(days=d)).strftime("%d-%b-%y")
            rows.append({
                "ahu_id": f["linked_ahu"],
                "fan_id": f["id"],
                "date": day,
                "fan_speed_pct": f["fan_speed_pct"],
                "rpm": f["rpm"],
                "power": f["power"],
                "current": f["current"],
                "voltage": f["voltage"],
                "temperature": f["temperature"],
                "vibration_x": f["vibration_x"],
                "vibration_y": f["vibration_y"],
                "vibration_z": f["vibration_z"],
                "alarm_message": f["alarm_message"],
            })
    return {"rows": rows}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    await seed_data()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
