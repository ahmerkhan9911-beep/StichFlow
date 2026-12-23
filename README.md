# StitchFlow Pro (React)

React + Vite version of the ASP.NET Core MVC frontend. Same markup, CSS and URLs.

## Run
Needs Node.js 18 or newer.

    npm install
    npm run dev

Open the URL printed in the terminal (usually http://localhost:5173).

## Demo logins
| Role | Email | Password |
|---|---|---|
| Admin | admin@stitchflow.pk | Admin@123 |
| Manager | manager@stitchflow.pk | Manager@123 |
| Tailor | tailor@stitchflow.pk | Tailor@123 |
| Receptionist | reception@stitchflow.pk | Desk@123 |

## Notes
- No backend: data lives in the browser (sessionStorage) and resets when the tab is closed.
  Login is a client-side demo only, not real security.
- Data: `src/data/sampleData.js`. State: `src/store.jsx`. One file per module in `src/pages/`.
