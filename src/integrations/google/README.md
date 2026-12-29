# Google integration

OAuth sign-in and the Drive/Sheets API adapters live here.

Required setup:
- Google Cloud project
- OAuth 2.0 Web Client ID with the deployed HTTPS origin configured
- Drive and Sheets APIs enabled

Use the signed-in user's delegated access. Do not commit client secrets. Request the narrowest viable scopes. The setup wizard must detect an existing Seichin Dojo folder/schema and be safe to resume after partial failure.
