# Herstel van het Drizzle-journaal

0009, 0010 en 0011 hebben al effect in de beoogde database. De correctie registreert alleen hun hashes en de oorspronkelijke `when`-waarden. De gewone migratierunner probeert anders bestaande DDL uit te voeren.

## Voor uitvoering

- Laat de SQL, de drie migratiebestanden en de koppeling aan de exacte releasecommits onafhankelijk beoordelen. Maak en controleer een herstelpunt. Leg vóór de correctie de negen journaalrijen vast.
- Verifieer in de beheerverbinding eerst project, branch, database en beheerrol. Vergelijk ook actuele kolommen, indexen, constraints, ACL’s, RLS en de effectieve loginrol met het lokale bewijs. Zet alle andere migratierunners stil. Geef het uitvoeringsvenster afzonderlijk vrij.
- Controleer bij de goedgekeurde uitvoering de twaalf hash/tijd-paren en leg de toegevoegde rij-ID’s vast. Bekijk de foutuitvoer van psql met `ON_ERROR_STOP` aan. De SQL staat buiten `drizzle/` en wordt niet automatisch uitgevoerd.

## Terugval

Vóór commit wordt de transactie bij een fout afgebroken. Na commit kan een beheerder onder apart akkoord alleen de drie vastgelegde journaalrijen terugnemen, onder dezelfde lock en zolang geen latere migratie is gestart. Vergelijk vooraf alle twaalf hash/tijd-paren en controleer achteraf opnieuw de oorspronkelijke negen. Bij een later migratieprobleem blijft het journaal de toegepaste wijzigingen volgen. Laat werkende app-tabellen en gebruikersgegevens buiten deze correctie.

## Synthetische regressieproef

Start een lege, wegwerpbare PostgreSQL 18-cluster met uitsluitend een eigen Unix-socket op poort 55493 en maak daarin alleen `dba_test_journal` aan. Geef de socketmap door via `DBA_TEST_PG_SOCKET` en voer `node --import tsx --test scripts/test-drizzle-journal.ts` uit vanuit de repository. De proef bouwt de keten op vanaf de bestaande migraties, maakt alle gegevens lokaal aan en controleert conflicterende journaalruns, een schema-afwijking en de eerstvolgende migratie. Verwijder daarna uitsluitend de testcluster.
