-- SaiverNET - MySQL Schema
-- Base de datos: smartsoft_saivernet
-- NOTA: SQL Server (saiverdb) es externo y de solo lectura, no incluido aquí.

CREATE DATABASE IF NOT EXISTS `smartsoft_saivernet`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `smartsoft_saivernet`;

-- Empresa
CREATE TABLE IF NOT EXISTS `empresa` (
  `id` int(11) NOT NULL,
  `rif` varchar(20) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `direccion` text DEFAULT NULL,
  `telefono1` varchar(20) DEFAULT NULL,
  `telefono2` varchar(20) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

-- Usuarios
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int(11) NOT NULL,
  `nickname` varchar(50) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `cargo` varchar(100) NOT NULL,
  `email` varchar(150) DEFAULT '',
  `pwd` varchar(128) NOT NULL,
  `admin` int(1) NOT NULL,
  `changepwd` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nickname` (`nickname`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

-- Bancos
CREATE TABLE IF NOT EXISTS `bancos` (
  `id` int(10) NOT NULL,
  `nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Instrumentos financieros
CREATE TABLE IF NOT EXISTS `instrumentos` (
  `id` int(10) NOT NULL,
  `descripcion` varchar(50) NOT NULL,
  `codtarj` varchar(10) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Caja
CREATE TABLE IF NOT EXISTS `caja` (
  `id` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `nrocaja` int(11) NOT NULL,
  `codtarj` varchar(10) NOT NULL,
  `tasa` decimal(10,4) NOT NULL,
  `tipooper` int(11) NOT NULL,
  `tasaigtf` decimal(6,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_a` (`fecha`,`nrocaja`,`codtarj`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- Caja detalle (productos por caja)
CREATE TABLE IF NOT EXISTS `cajadet` (
  `id` int(11) NOT NULL,
  `idparent` int(11) NOT NULL,
  `codprod` varchar(15) NOT NULL,
  `descrip` varchar(40) NOT NULL,
  `cantidad` int(11) NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  `tipoprecio` int(11) NOT NULL,
  `precio1` decimal(16,2) NOT NULL,
  `precio2` decimal(16,2) NOT NULL,
  `precio3` decimal(16,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_a` (`idparent`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci;

-- Cierre de caja
CREATE TABLE IF NOT EXISTS `cierrecaja` (
  `id` int(10) NOT NULL,
  `fecha` date NOT NULL,
  `codusua` varchar(10) NOT NULL,
  `cerrado` int(1) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_fecha_codusua` (`fecha`,`codusua`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cierre caja - cliente
CREATE TABLE IF NOT EXISTS `cierrecaja3` (
  `id` int(10) NOT NULL,
  `idparent` int(10) NOT NULL,
  `idcli` int(10) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cdx_idparent` (`idparent`),
  KEY `cdx_idcli` (`idcli`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Cierre caja - detalle 1 (totales por tarjeta)
CREATE TABLE IF NOT EXISTS `cierrecajadet1` (
  `id` int(10) NOT NULL,
  `idparent` int(10) NOT NULL,
  `codtarj` varchar(10) NOT NULL,
  `total` decimal(16,2) NOT NULL,
  `recibido` decimal(16,2) NOT NULL,
  `diferencia` decimal(16,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_idparent` (`idparent`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cierre caja - detalle 2 (referencias de pago)
CREATE TABLE IF NOT EXISTS `cierrecajadet2` (
  `id` int(10) NOT NULL,
  `idparent` int(10) NOT NULL,
  `idmed` int(10) NOT NULL,
  `codtarj` varchar(10) NOT NULL,
  `fecha` date NOT NULL,
  `referencia` varchar(20) NOT NULL,
  `idban` int(10) NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  `dt` int(1) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_idparent` (`idparent`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cierre caja - detalle 3 (líneas de productos)
CREATE TABLE IF NOT EXISTS `cierrecajadet3` (
  `id` int(10) NOT NULL,
  `idparent` int(10) NOT NULL,
  `idrow` int(10) NOT NULL,
  `codigo` varchar(20) NOT NULL,
  `descrip` varchar(50) NOT NULL,
  `tipoprecio` varchar(1) NOT NULL,
  `precio` decimal(16,2) NOT NULL,
  `cantidad` int(10) NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_idparent` (`idparent`) USING BTREE,
  KEY `cdx_idrow` (`idrow`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Entradas (CxC)
CREATE TABLE IF NOT EXISTS `entradas` (
  `id` int(10) NOT NULL,
  `idparent` int(10) NOT NULL,
  `idcli` int(10) NOT NULL,
  `nomcli` varchar(50) NOT NULL,
  `codtarj` varchar(10) NOT NULL,
  `descrip` varchar(50) NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cdx_idparent` (`idparent`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Inventario - movimientos (importaciones)
CREATE TABLE IF NOT EXISTS `inv_movimientos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `numerod` varchar(20) NOT NULL,
  `origen` varchar(3) NOT NULL COMMENT 'OPI o COM',
  `fechallegada` date DEFAULT NULL,
  `vehiculo` varchar(100) DEFAULT '',
  `valorcif` decimal(18,2) DEFAULT 0.00,
  `impimport` decimal(18,2) DEFAULT 0.00,
  `tasaaduana` decimal(18,2) DEFAULT 0.00,
  `observ` text DEFAULT NULL,
  `nro_dua` varchar(20) DEFAULT '',
  `monto_fianza` decimal(18,2) DEFAULT 0.00,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_documento` (`numerod`,`origen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Inventario - códigos de arancel
CREATE TABLE IF NOT EXISTS `inv_prod_arancel` (
  `codprod` varchar(20) NOT NULL,
  `codigo_arancel` varchar(20) DEFAULT NULL,
  `rebaja_fianza` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`codprod`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
