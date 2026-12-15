# Google and Apple sign-in for 7Stories

Use the [owner console](https://www.7stories.com/admin) Settings page to check which providers have credentials. A configured status means the variables are present. A real sign-in confirms the setup.

## Google

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients) and choose the 7Stories project. Configure the app branding and audience for your customers. For testing, add a test account.
2. Create an OAuth client of type Web application. Register this exact authorized redirect URI.

   https://www.7stories.com/api/auth/google/callback

3. Save the client ID as `GOOGLE_CLIENT_ID` and the client secret as `GOOGLE_CLIENT_SECRET` in Railway. Publish your Google app to the intended audience when ready.

## Apple

1. Open [Apple Developer identifiers](https://developer.apple.com/account/resources/identifiers/list). Use an Apple Developer membership and a primary App ID with Sign in with Apple enabled.
2. Create a Services ID and enable Sign in with Apple for it. Associate the primary App ID. Add the website domain `www.7stories.com` and the exact return URL below.

   https://www.7stories.com/api/auth/apple/callback

3. Create a Sign in with Apple key for the primary App ID. Download the .p8 file and store it securely. Apple only offers the download once.
4. Set `APPLE_CLIENT_ID` to the Services ID, `APPLE_TEAM_ID` to the team ID, `APPLE_KEY_ID` to the key ID, and `APPLE_PRIVATE_KEY` to the complete PEM contents of the .p8 file, including the BEGIN and END lines. The server generates short-lived Apple client secrets automatically.
5. In Apple's Sign in with Apple email communication settings, register `info@7stories.com` as a source for Private Email Relay and verify delivery through Resend. Hide My Email can create a distinct 7Stories account. Use Share My Email to match an existing 7Stories email.

## Activation and testing

Save secrets only in the [Railway project](https://railway.com/project/be335227-c760-4bf7-b1dc-1ef7c8e2930c) under production → 7stories → Variables. Deploy changes. Each provider enables independently. Keep secrets out of chat, Git and public variables.

Open https://www.7stories.com/signup in a private browser window. Select the provider, accept the prompt, then enter the 7Stories email code for the first connection. Check that the correct projects and credits appear. Sign out and sign back in at https://www.7stories.com/login with the same provider. Owner access still requires email confirmation. Use the www address throughout.
