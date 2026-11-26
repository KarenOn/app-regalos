# Regalos sin repetir 🎁

App web para crear listas de regalos por grupos y elegir regalos en secreto.

## Ponerla en marcha (una sola vez)

1. **Base de datos**: en Supabase abre *SQL Editor* → *New query*, pega todo el contenido de `supabase/schema.sql` y presiona *Run*.
2. **Registro sin correo de confirmación** (recomendado para empezar): en Supabase ve a *Authentication* → *Sign In / Providers* → *Email* y desactiva **Confirm email**.
3. **Clave**: en Supabase ve a *Project Settings* → *API Keys*, copia la clave **anon / public** y pégala en el archivo `.env.local` en lugar de `PEGA_AQUI_TU_ANON_KEY`.
4. **Node.js**: instala la versión LTS desde https://nodejs.org (si aún no lo tienes).

## Usarla en tu computadora

Abre una terminal en esta carpeta y escribe:

```
npm install
npm run dev
```

Luego abre http://localhost:3000

## Cómo está organizada

- `supabase/schema.sql` → tablas y reglas de privacidad (los apartados son anónimos)
- `app/login` → registro e inicio de sesión
- `app/page.js` → inicio con tus grupos (crear / unirse con código)
- `app/grupo/[id]` → personas del grupo + código de invitación
- `app/lista/[userId]` → lista de otra persona, para apartar regalos
- `app/mi-lista` → tu lista, agregar y editar regalos
- `app/yo-regalo` → los regalos que tú vas a dar
- `app/perfil` → tu nombre y cerrar sesión
- `app/unirse/[código]` → link de invitación
