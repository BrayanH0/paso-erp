> **Entrega local 1.3.0 del 15/11/2026, reemplazada por la publicación web (CC-08).** Este documento se conserva como histórico: las rutas y pasos que menciona son los de aquella entrega. El producto vigente está en el [README](../../README.md) y en [DESPLIEGUE_RAILWAY.md](../DESPLIEGUE_RAILWAY.md).

# Instalar PASO ERP en Windows

Entrega para Windows de 64 bits, x64 o ARM64. El ZIP trae el instalador de PASO, una copia editable del código y los MSI oficiales de Node.js con npm.

## Instalación

1. Haz clic derecho sobre el ZIP y pulsa **Extraer todo**. Abre la carpeta extraída.
2. Ejecuta **Instalar-PASO-ERP.exe**. Elige la carpeta que contendrá el proyecto y pulsa **Instalar**. Por defecto, se crea `PASO-ERP` en Documentos.
3. El asistente comprueba que Node.js 22.14 o posterior pueda abrir SQLite y que npm esté disponible. Si falta, ejecuta el MSI oficial incluido para la arquitectura del equipo. Atiende la solicitud de Windows si aparece. Esta instalación de Node puede requerir permisos de administrador.
4. Al aparecer **Instalación lista**, abre una terminal nueva dentro de la carpeta `PASO-ERP`, donde está `package.json`.
5. Ejecuta `npm start` y abre <http://127.0.0.1:3100>. Mantén la terminal abierta mientras lo uses. En PowerShell, si se bloquea `npm.ps1`, usa `npm.cmd start`.

La primera ejecución crea `data/erp.sqlite` en la instalación de destino. Para detener el servidor, pulsa `Ctrl+C`. Para trabajar sobre el código con reinicio automático, usa `npm run dev`.

## Cuentas de prueba

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | `admin@paso.pe` | `Admin123!` |
| Vendedor con permiso de caja | `ventas@paso.pe` | `Ventas123!` |
| Almacén | `almacen@paso.pe` | `Almacen123!` |

Elige una cuenta en la pantalla de acceso y pulsa **Entrar a mi tienda**.

## Si ya existe una instalación

El asistente crea una carpeta nueva. Si ya hay una carpeta `PASO-ERP` en el lugar elegido, selecciona otra ubicación. Para actualizar conservando tus datos, apaga el servidor y respalda la carpeta `data/` antes de sustituir el código. Consulta la guía de instalación dentro del proyecto para trasladar una base entre computadoras.

Si Windows restringe la ejecución del asistente de PASO, puedes extraer `PASO-ERP-fuente.zip` y usar la instalación por consola. Para instalar Node desde el paquete, abre el MSI de tu arquitectura en `requisitos/`. Tras instalar Node, abre una terminal nueva y confirma `node --version` y `npm.cmd --version`.

## Reconstruir el ZIP de Windows

Los MSI de Node.js 24.22.3 LTS se obtienen de la [publicación oficial de Node.js](https://nodejs.org/en/blog/release/v24.22.3). El compilador C# de .NET Framework genera el asistente. El empaquetador y el asistente comprueban los SHA-256 publicados para los MSI.

```powershell
& .\scripts\crear-entrega.ps1 -Nombre 'PASO-ERP-codigo.zip'
& .\scripts\crear-instalador.ps1 -Fuente '.\entrega\PASO-ERP-codigo.zip' -CarpetaNode 'C:\ruta\a\los\MSI'
```
