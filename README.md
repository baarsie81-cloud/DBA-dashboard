# DBA Hypotheekdashboard

Intern hypotheekdossieroverzicht voor DBA Advies.

## Starten

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Authenticatie

Gebruikers melden zich aan via `/login` met een persoonlijke e-mailcode van Neon Auth. Managers beheren toegang via `/gebruikersbeheer`. De server controleert bij ieder beveiligd verzoek de actuele toegang. Na één uur zonder verlengende activiteit is opnieuw inloggen nodig.

Gebruik `.env.example` voor de namen van de instellingen. Werk met een aparte synthetische database en Auth-omgeving. Zie [het authenticatie- en vrijgavedraaiboek](docs/auth-security.md) voor de productie-inrichting.

## Database

Gebruik de Drizzle-commando’s uitsluitend op de bedoelde database. Een lege ontwikkelomgeving heeft voor migratie 0010 lokaal de rol `dba_dashboard_runtime` nodig. De productiestap gebruikt uitsluitend de vooraf beoordeelde SQL uit het draaiboek wegens de historische migratieregistratie. Gebruik ontwikkelseeds alleen in een synthetische omgeving.

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- lucide-react (iconen)
- Drizzle ORM + Neon/PostgreSQL
- Neon Auth (persoonlijke e-mailcodes)
