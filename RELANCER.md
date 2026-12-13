# 🔄 Restart Everything – Steps

## 1. Close all terminals

Close the terminals running the backend or Expo (trash icon or Ctrl+C).

## 2. Terminal 1 – Backend

```bash
cd backend
npm run dev
```

**You should see:**
- `DATABASE_URL chargé: Oui (Supabase)` (database URL loaded)
- `Connecté à la base de données` (connected to the database)
- `API Wedding Planner démarrée sur http://localhost:3003` (API started)

❌ If you see "DATABASE_URL manquant" (missing) → make sure you are in the `backend/` folder before starting.

## 3. Terminal 2 – Expo app

```bash
cd MonApp
npx expo start
```

Then press **`i`** to open the iPhone simulator.

## 4. Test sign-up

1. In the app: tap **Inscription** (Sign up)
2. Fill in last name, first name and email
3. Tap **S'inscrire** (Sign up)

---

## If port 3003 is already in use

```bash
kill $(lsof -t -i:3003)
```

Then run `npm run dev` again in the backend folder.
