# Transactional email domain setup

Plunk is the sole transactional email provider. Configure `PLUNK_SECRET_KEY` and `PLUNK_FROM_EMAIL=reservas@nomadafantasma.com` in the intended Vercel environment. Verify the sending domain in Plunk using the DNS records shown in its dashboard. Preserve existing DNS records until their ownership and purpose have been checked. Verify a real transactional delivery before releasing changes.
