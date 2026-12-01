# QuickDrop Bucket — Manual Setup & Deployment Guide

Everything in this ZIP is pre-configured for **Next.js (App Router) + Supabase (Database + File Storage) + Vercel**.
Follow these 5 steps in order to go live in ~10 minutes (100% Free, No Credit Card Required).

---

## Step 1: Create Your Free Supabase Account (Database + File Storage)
1. Go to https://supabase.com and sign in with GitHub.
2. Click **New Project**:
   - Name: `quickdrop-bucket`
   - Database Password: (save it anywhere safe)
   - Region: Choose **Mumbai (ap-south-1)** for fastest speeds in India.
   - Click **Create new project** (~1-2 minutes).

---

## Step 2: Create the Database Tables & Storage Bucket
1. **Create Tables:**
   - In Supabase left sidebar, click **SQL Editor** -> **New query**.
   - Open `supabase/schema.sql` from this project, copy everything, paste it into the SQL Editor, and click **Run**.
2. **Create File Storage Bucket:**
   - In Supabase left sidebar, click **Storage** -> **New bucket**.
   - Bucket Name: `bucket-files` (exact spelling).
   - Keep **Public bucket** turned **OFF** (our server generates secure signed upload & download URLs).
   - Click **Save**.

---

## Step 3: Get Your 2 API Keys
1. In Supabase left sidebar, click **Project Settings** (gear icon) -> **API** (or **API Keys**).
2. Copy these two values:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **service_role (secret) key** -> `SUPABASE_SERVICE_ROLE_KEY`

*(Never share or commit your `service_role` key to GitHub!)*

---

## Step 4: Test Locally on Your Laptop (Optional but Recommended)
1. Extract this ZIP folder and open it in PowerShell / VS Code.
2. Copy `.env.example` to `.env.local` and paste your 2 Supabase values.
3. Run:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser, enter any Bucket ID (e.g., `test1`), upload a file, and save a note!

---

## Step 5: Push to GitHub & Deploy Automatically to Vercel
1. Create a **new empty repository** on GitHub (e.g., `quickdrop-bucket`).
2. Inside your extracted project folder, run:
   ```bash
   git init
   git add .
   git commit -m "Initial QuickDrop Bucket app"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/quickdrop-bucket.git
   git push -u origin main
   ```
   *(Make sure `.env.local` is NOT pushed — `.gitignore` already blocks it automatically.)*
3. Go to https://vercel.com -> **Add New Project** -> Import your `quickdrop-bucket` GitHub repo.
4. Before clicking Deploy, expand **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service_role key
   - `SUPABASE_STORAGE_BUCKET` = `bucket-files`
   - `CRON_SECRET` = any random password string
5. Click **Deploy**!

From now on, **every time you `git push` to `main` on GitHub, Vercel automatically rebuilds and updates your live site.**
