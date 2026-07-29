-- SaiverNET - Seed Data
-- Inserta empresa por defecto y usuario admin
-- La contraseña se almacena con SHA3-512.
-- Por seguridad, CAMBIA LA CONTRASEÑA después del primer inicio de sesión.

USE `smartsoft_saivernet`;

-- Empresa por defecto
INSERT INTO `empresa` (`id`, `rif`, `nombre`, `direccion`, `telefono1`, `telefono2`, `email`)
VALUES (1, 'J-12345678-9', 'MI EMPRESA, C.A.', 'Direccion de la empresa', '+58 412 123 4567', '', 'empresa@ejemplo.com');

-- Usuario admin (contraseña: admin)
INSERT INTO `usuarios` (`id`, `nickname`, `nombre`, `cargo`, `email`, `pwd`, `admin`, `changepwd`)
VALUES (1, 'admin', 'Administrador', 'Administrador del Sistema', 'admin@ejemplo.com', SHA3('admin', 512), 1, 0);
