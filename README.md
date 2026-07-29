# SaiverNET

Sistema de gestión empresarial con frontend React + Vite y backend PHP.

## Estructura del monorepo

```
saivernet/
├── frontend/       # React 19 + Vite 8 (JavaScript, JSX)
├── backend/        # API PHP (XAMPP / servidor web)
├── database/       # Schema y seed para MySQL
└── README.md
```

## Requisitos

- **Node.js** >= 18
- **PHP** >= 7.4 con extensiones: `mysqli`, `sqlsrv`, `mbstring`
- **Composer**
- **MySQL** 8+ o MariaDB 10.4+
- **SQL Server** (opcional) — externo, solo lectura (ODBC Driver 17)
- **Servidor web** (Apache / XAMPP / Laragon)

## Configuración rápida

### 1. Base de datos MySQL

Ejecuta los scripts en orden:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

Esto crea la base de datos `smartsoft_saivernet` con todas las tablas y un usuario `admin` con contraseña `admin`.

### 2. Backend

```bash
cd backend
composer install
```

Copia el archivo de configuración:

```bash
cp dbinfo.example.php dbinfo.php
# o configura las variables de entorno:
#   SAIVERNET_MYSQL_HOST, SAIVERNET_MYSQL_USER, SAIVERNET_MYSQL_PWD
#   SAIVERNET_SQL_HOST,   SAIVERNET_SQL_USER,   SAIVERNET_SQL_PWD
```

- Coloca la carpeta `backend/` en la raíz de tu servidor web (ej. `htdocs/saivernet/`)
- O configura un VirtualHost apuntando a `backend/`
- El SQL Server es externo y opcional — sin él los módulos SAINT no funcionarán

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

- El frontend inicia en `http://localhost:5173`
- El proxy de Vite redirige `/api.php` al backend
- Para producción: `npm run build` (genera en `frontend/dist/`)

#### Variables de entorno del frontend

| Variable | Dev | Producción |
|----------|-----|------------|
| `VITE_API_URL` | `/api.php` (proxy) | `/saivernet/backend/api.php` |

Ver `frontend/.env.example` y `frontend/.env.production`.

### 4. Acceder

- Usuario: `admin`
- Contraseña: `admin`

**Cambia la contraseña después del primer inicio de sesión.**

## SQL Server (SAINT)

El sistema se conecta a una base de datos SQL Server externa (`saiverdb`) para:

- Productos (`saprod`)
- Facturación (`safact`, `saitemfac`)
- Medios de pago (`satarj`, `saipavta`)
- Usuarios (`ssusrs`)
- DUAS y fianzas

Configura el host vía la variable de entorno `SAIVERNET_SQL_HOST` o en `backend/dbinfo.php`.

## Licencia

Uso interno — SmartSoft.
