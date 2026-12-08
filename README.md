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

- `npm test`: pruebas (usan la base de datos local). Necesitan el catálogo vacío: mientras corren, las filas de `address` y `catalogue_import` se guardan en el esquema `parked_by_tests` y al terminar se restauran (ver `test/global-setup.ts`).
- `npm run typecheck`, `npm run lint`, `npm run format`.
- `npm run db:reset`: vuelve a aplicar todas las migraciones de `supabase/migrations`.
