process.env.NODE_ENV = "test";
process.env.CLERK_SECRET_KEY ??= "sk_test_dummy_clerk_secret_key_for_unit_tests";
process.env.SENDGRID_API_KEY ??= "SG.dummy_sendgrid_key_for_tests";
process.env.SENDGRID_FROM_EMAIL ??= "noreply@example.com";
process.env.GITHUB_TOKEN ??= "ghp_dummy_github_token_for_tests";
process.env.FRONTEND_URL ??= "http://localhost:3000";
process.env.PORT ??= "0";
