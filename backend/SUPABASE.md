# Supabase Setup

## Step 1: Get the connection string

1. Go to [supabase.com](https://supabase.com) → your project
2. Click **⚙️ Project Settings** (bottom left)
3. Open the **Database** tab
4. In **Connection string**, select the **URI** tab
5. Copy the URL (it looks like `postgresql://postgres.xxx:xxx@...`)
6. Replace `[YOUR-PASSWORD]` with your project password if asked

## Step 2: Create the .env file

In the `backend/` folder, create a `.env` file:

```bash
cp .env.example .env
```

Open `.env` and paste your connection string:

```
DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-xx.pooler.supabase.com:6543/postgres
PORT=3001
NODE_ENV=development
```

## Step 3: Create the table in Supabase

1. Open the **SQL Editor** (Supabase)
2. Copy the content of `backend/src/db/init.sql`
3. Paste it into the editor and click **Run**

**If the `users` table already exists** (without some columns):

- Without `date_mariage`: run `add-date-mariage.sql`
- For the budget: run `add-budget.sql`
- Without `mot_de_passe`: run `add-mot-de-passe.sql`
- For the wedding location: run `add-wedding-location.sql` (or let the backend add the columns on startup)

## Step 4: Test

```bash
cd backend
npm run dev
```

You should see: `✅ Connecté à la base de données` (connected to the database)
