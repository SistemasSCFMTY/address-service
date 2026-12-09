# address-service

Consulta de códigos postales de México a partir del Catálogo Nacional de Códigos Postales, elaborado por el Servicio Postal Mexicano.

## Desarrollo local

Requiere Node 24, pnpm (`corepack enable` instala la versión fijada en `package.json`) y Docker.

```sh
pnpm install
pnpm db:start                    # base de datos local (Supabase CLI)
cp .dev.vars.example .dev.vars   # valores locales: `pnpm supabase status`
pnpm dev
```

- `pnpm test`: pruebas (usan la base de datos local). Necesitan el catálogo vacío: mientras corren, las filas de `address` y `catalogue_import` se guardan en el esquema `parked_by_tests` y al terminar se restauran (ver `test/global-setup.ts`).
- `pnpm typecheck`, `pnpm lint`, `pnpm format`.
- `pnpm db:reset`: vuelve a aplicar todas las migraciones de `supabase/migrations`.
