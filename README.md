# Knightly 2.8.17
Use Node 22.13+ with npm on Linux. Run these commands in order from this folder.

    npm ci
    npm run build
    cd ship
    npm ci
    npm run build
    cd ..
    npm run dev

Open http://localhost:4370. This local test uses /dev/shm and resets on machine restart. The browser regression tests expect /usr/bin/chromium. From another terminal run node tests/google-flow.mjs and TEST_PORT=4370 node tests/offline.mjs. The recovery test uses temporary databases and port 4381.

## Publishing
The ship folder is the Node service. Run python3 scripts/package-embarko.py after building to make a deployment archive one level above the project. The public account database is intentionally absent. Keep ship/.embarko-base local. This source targets the existing knightly-chess app. For an independent fork remove the appId and base deployment, change canonical domain in prepare-ship.mjs and set PUBLIC_ORIGIN to your exact HTTPS origin before configuring Google sign-in. Create a Web application OAuth client in Google Cloud. Add the exact site origin in Authorized JavaScript origins and set GOOGLE_CLIENT_ID in Embarko. Guests can play until configured. There is no automatic mapping from previous passkey accounts. Keep DATA_DIR absolute and persistent. Use a single writer and one replica. Set OWNER_ID only to your verified Knightly account UUID using private service settings. Leave LOCAL_TEST unset on hosted servers. The old Netlify database and credentials are separate.

## 2.8.17 regression checks
Run node tests/content12.mjs to check the positions and legal continuations. After starting the local service, run the browser checks from another Linux terminal.

    export TEST_PORT=4370
    for name in themes12 ui12 sim12 review12 palette12 sweep12; do node tests/$name.mjs || break; done

For private-room, arena and security tests use only disposable local data. Never point tests at hosted services. The security test expects TEST_SHIP to point to the absolute path of the locally built ship directory. The old-cache upgrade test needs OLD_PUBLIC to point to the previous build's public folder.
