CureCue
Detect Early. Alert Instantly. Care Better.
A browser-based early-warning decision-support prototype that helps hospital teams notice patient deterioration and coordinate bedside care.
Built by Team Auron for problem statement PS-HEALTH-02 (Advanced): Early-Warning System for Patient Deterioration. Reference: PhysioNet. Patient data in this project is synthetic.
The problem
Early signs of deterioration are easy to miss on busy wards, charts are often incomplete, and a warning only helps if it reaches someone on duty. CureCue explores how one dashboard could address these gaps.
Meeting the problem statement
Requirement	CureCue
Combine vitals and trends	Threshold rules plus a trend-aware risk score
Handle missing or irregular data	Carry forward, baseline or leave missing
Explain alerts	Triggered rules and each vital's contribution
Staff review and documentation	Role-based portals, acknowledgement, clinical responses and history
No treatment advice beyond scope	A decision-support aid for clinical review, not diagnosis or treatment
Evaluate alert quality	Planned (see Evaluation)
Features
Detection
Rule-based warning and critical alarms for SpO₂, heart rate, systolic blood pressure, respiratory rate and temperature
Explainable risk score using current values, Shock Index and recent trends, showing each vital's contribution
Missing readings can be carried forward (up to 4 hours), replaced with a baseline or left missing
Workflow
Administrator, duty nurse and doctor portals
Patients, wards, beds, transfers, staff and attendance
Alerts routed to on-duty nurses, audible alarm, assistance requests and history
Trend charts and simulated critical events
How it works
```
Simulated vitals ──► Missing-data handling ──┬─► Clinical rules ──┬─► Combined risk ──► Alerts
                                             └─► Risk score ──────┘
```
The risk score is a hand-weighted surrogate styled on a Random Forest. It is not a trained machine-learning model.
Privacy and security
Data stays in the browser (localStorage).
Sign-in is for demonstration only, with a shared demo password checked in the browser. It is not real authentication.
Use synthetic data only. Never enter real patient information.
Run locally
Requires Node.js (a current LTS release).
```bash
npm install
npm run dev
```
Open http://localhost:3000. The demo password is `password`.
Project structure
```
src/components   portals, patient views, alerts, charts
src/data         demo patients, staff and settings
src/lib          detection engine, scoring, storage, alarm audio
src/types        TypeScript types
```
Evaluation
No formal results yet. The planned measures, using labelled synthetic or approved research data, are:
Alert quality: sensitivity and positive predictive value
Timeliness: time from first alert to the deterioration event
False alarms: false alerts per 100 patient-days
Limitations
Not clinically validated, and not a medical device.
Patient readings are simulated; there is no connection to monitors or hospital records.
Data is not shared between devices.
Roadmap
A trained and validated model, secure sign-in, a shared database and integration with bedside monitors.
Team
Name	Role	Contribution
Aaswitha Sarika	Team Lead	Coding
Thammina Tejaswi	Developer	Coding
Shaik Shazid	Developer	Coding
AI assistance and credits
Developed with the help of Google AI Studio and other AI tools. Built with React, TypeScript, Vite, Tailwind CSS, Recharts and Lucide.
