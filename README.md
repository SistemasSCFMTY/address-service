# address-service

Consulta de códigos postales de México a partir del Catálogo Nacional de Códigos Postales, elaborado por el Servicio Postal Mexicano.

## Desarrollo local

Requiere Node 24 y Docker.

```sh
npm install
npm run db:start                 # base de datos local (Supabase CLI)
cp .dev.vars.example .dev.vars   # valores locales: `npx supabase status`
npm run dev
```

- `npm test`: pruebas (usan la base de datos local).
- `npm run typecheck`, `npm run lint`, `npm run format`.
- `npm run db:reset`: vuelve a aplicar todas las migraciones de `supabase/migrations`.
