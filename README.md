# Assessment cloud deploy

Objetivo: publicar RTM, PKM y dashboard sin abrir puertos ni depender del portátil encendido.

## Arquitectura recomendada
- **Cloudflare Pages**: sirve la web estática
- **Supabase**: guarda resultados, comentarios e inicios de sesión

## Lo que ya está preparado
- `site/es/` → RTM / RTM+PKM CS v8.2
- `site/pkm-v3/` → PKM v3
- `site/dashboard/` → dashboard
- `site/assessment-api.js` → capa común para Supabase
- `supabase-schema.sql` → tablas y políticas iniciales

## Paso 1 — Crear proyecto en Supabase
1. Crear proyecto nuevo
2. Abrir SQL Editor
3. Ejecutar `supabase-schema.sql`
4. Copiar:
   - **Project URL**
   - **anon public key**

## Paso 2 — Configurar la web
Editar `site/config.js` con:

```js
window.ASSESSMENT_CONFIG = {
  supabaseUrl: 'https://TU-PROYECTO.supabase.co',
  supabaseAnonKey: 'TU_ANON_KEY',
  siteLabel: 'Tritium Training Assessments'
};
```

## Paso 3 — Publicar en Cloudflare Pages
### Si usas este repo como repo independiente
1. Subir **el contenido de esta carpeta** a un repo GitHub nuevo (por ejemplo `assessment-cloud`)
2. En Cloudflare Pages → **Create project**
3. Conectar repo
4. Configuración:
   - **Framework preset**: None
   - **Build command**: *(vacío)*
   - **Build output directory**: `site`
5. Deploy

### Si lo publicas desde el repo grande del workspace
1. En Cloudflare Pages → **Create project**
2. Conectar el repo grande
3. Configuración:
   - **Framework preset**: None
   - **Build command**: *(vacío)*
   - **Build output directory**: `apps/assessment-cloud/site`
4. Deploy

## Paso 4 — URLs esperadas
- `/` → redirige a RTM
- `/es/` → RTM
- `/pkm-v3/` → PKM
- `/dashboard/` → dashboard

## Qué guarda Supabase
### `assessment_results`
- técnico
- test
- modelo
- hora inicio / fin
- duración
- nota
- pass/fail
- nivel
- fallos críticos
- payload completo

### `assessment_comments`
- comentarios internos por pregunta

### `assessment_session_starts`
- inicio del intento
- técnico
- path
- user agent

## Seguridad / tradeoff actual
La versión preparada prioriza **ponerlo en marcha rápido**.
Por eso las políticas permiten lectura/escritura desde frontend con la **anon key**.

Eso vale para piloto, pero para producción recomiendo una de estas 2 mejoras:
1. **Cloudflare Access** delante del dashboard y assessments
2. **Supabase Auth + RLS más estricta**

Si quieres algo práctico y rápido, yo haría:
- assessment abierto solo a quien tenga el link
- dashboard protegido con Cloudflare Access

## Qué comprobar después del deploy
1. Abrir RTM
2. Abrir PKM
3. Completar un test corto
4. Ver que aparece en dashboard:
   - técnico
   - nota
   - tiempo
   - fecha
5. Añadir comentario y comprobar que queda guardado

## Nota importante
El dashboard ya no depende del backend Python local.
Todo sale de Supabase.

## GitHub rápido
Si quieres publicarlo como repo independiente:

```bash
cd /home/petete/.openclaw/workspace/apps/assessment-cloud
git init
git add .
git commit -m "Initial assessment cloud deploy"
git branch -M main
git remote add origin <TU_REPO_GITHUB>
git push -u origin main
```
