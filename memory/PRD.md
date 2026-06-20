# AAD TECH — Smart AHU Management Mobile App

## Overview
A native mobile companion app for the AAD TECH Smart AHU Management Cloud Platform. Built with Expo (React Native) + FastAPI + MongoDB. Helps facility managers and operators monitor Air Handling Units, EC Fans, and alarms in real time, with WhatsApp alert delivery.

## Tech Stack
- **Frontend**: Expo Router 6, React Native 0.81, react-native-gifted-charts, react-native-reanimated, expo-image
- **Backend**: FastAPI, Motor (MongoDB), PyJWT, bcrypt, Twilio (WhatsApp)
- **Auth**: JWT (bearer token in AsyncStorage)

## Core Features
1. **Login** — JWT auth, admin / admin123 seeded.
2. **Dashboard** — Live KPIs (Total AHUs, Running, Critical, Energy Efficiency, Air Flow, RPM, Power, Energy), interactive floor map with status-colored AHU pins, Energy Consumption bar chart, Area ΔP line chart, Active Alarms preview, 10s auto-refresh + pulsing LIVE indicator.
3. **AHUs / EC Fans** — Toggle between AHU and EC Fan list. Filter chips (All / Running / Warning / Critical). Card-based layout showing live parameters; tap AHU for detail screen with full param grid, RPM and temperature trend lines (1H/24H/7D/30D), linked EC Fans + vibration X/Y/Z.
4. **Alarms** — Severity filter chips (Critical/Major/Warning/Minor), each alarm card has severity-coloured left border, threshold info, **WhatsApp** quick-send button, and Acknowledge action.
5. **Settings** — Profile, WhatsApp Alarms toggle, editable WhatsApp number, Test WhatsApp button (opens native WhatsApp), push toggle, temperature unit / refresh interval, admin links, report categories, logout.

## WhatsApp Integration
- Endpoint `POST /api/alarms/{id}/whatsapp` — uses Twilio if `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` are set in `backend/.env`. Without creds, it logs the message and the mobile app falls back to deep-linking `whatsapp://send?phone=...&text=...` so the operator can forward it from their own WhatsApp.
- Notification body includes severity, asset, parameter, threshold, message and timestamp.

## Seed Data
- 1 admin user (admin / admin123)
- 8 AHUs with mixed statuses across Manufacturing Block A / Floor 1
- 6 EC Fans with vibration X/Y/Z metrics
- 8 active alarms (2 critical, 2 major, 2 warning, 2 minor)
- Global settings record

## Key Endpoints (all prefixed with `/api`)
- `POST /auth/login`, `GET /auth/me`
- `GET /dashboard/kpis`, `GET /dashboard/energy-trend`, `GET /dashboard/area-dp`
- `GET /ahus`, `GET /ahus/{id}`, `GET /ahus/{id}/trend`
- `GET /fans`, `GET /fans/kpis`
- `GET /alarms`, `POST /alarms/{id}/acknowledge`, `POST /alarms/{id}/whatsapp`
- `GET /settings`, `PUT /settings`
- `GET /reports/ec-fan-performance`
