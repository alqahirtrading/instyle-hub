# Troubleshooting: "Failed to fetch (api.supabase.com)"

This error means the app could not reach Supabase’s API. The request failed at the network level before getting a response.

## 1. Check your connection

- **Device/emulator:** Ensure it has internet (Wi‑Fi or mobile data).
- **Simulator:** On Mac, the simulator uses the host’s network; check your Mac’s connection.
- **Physical device:** Confirm the device can load other websites or apps that use the internet.

## 2. Supabase project paused (common on free tier)

Free-tier projects **pause after ~1 week of no requests**.

- Open [Supabase Dashboard](https://supabase.com/dashboard) and select your project.
- If you see **“Project is paused”**, click **Restore** and wait a minute.
- Try the app again.

## 3. Verify project URL

Your project URL should look like:

`https://<project-ref>.supabase.co`

In this app it’s set in `constants/ApiUtills.ts` as `SupabaseUrl`. The project ref (e.g. `zcfdficqeguqkkqvhxps`) must match the project in the dashboard. If you created a new project, update `SupabaseUrl` and `SupabaseKey` in that file.

## 4. Firewall / VPN / corporate network

- **Corporate or school Wi‑Fi** often blocks non-standard ports or domains. Try mobile data or another network.
- **VPN:** Disable it temporarily or try a different region.
- **Firewall:** Ensure `*.supabase.co` (or at least `api.supabase.com` and your project URL) is not blocked.

## 5. Running the SQL diagnostics script

If you see “Failed to fetch” when running the diagnostics script:

- Run it in **Supabase Dashboard → SQL Editor**, not in the app.
- Use a browser where you’re logged into Supabase and the project is **not** paused.
- If the dashboard itself fails to load, the problem is network or Supabase status (see below).

## 6. Supabase status

Check [Supabase Status](https://status.supabase.com/) for incidents. If there’s an outage, wait until it’s resolved.

## 7. In the app: avoid treating network errors as logout

The app is written so that **temporary network errors do not log you out**. If you still get sent to the login screen during “Failed to fetch”:

- Make sure the latest fixes are in place (auth slice preserving profile on fetch failure, splash not redirecting to login on timeout when authenticated).
- If the problem continues, report when it happens (e.g. right after opening the app, after long idle, on Wi‑Fi vs mobile data).
