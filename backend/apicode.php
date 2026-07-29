<?php
require_once __DIR__ . '/session-manager.php';
require_once __DIR__ . '/mysql-data-manager.php';
require_once __DIR__ . '/sqlserver-data-manager.php';
require_once __DIR__ . '/dbinfo.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

define('SMARTSOFT_CXC', 'saiver_cxc');
define('SMARTSOFT_DB', 'smartsoft_saivernet');
define('SAINT_DB', 'saiverdb');

/**
 * Normaliza textos provenientes de SQL Server para evitar caracteres de control.
 */
function sanitizeSaintText($value)
{
    if ($value === null) {
        return '';
    }

    $text = (string) $value;
    $text = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $text);
    if ($text === null) {
        $text = (string) $value;
    }

    return trim($text);
}

/**
 * Escapa comillas simples para literales SQL armados por concatenación.
 */
function escapeSqlLiteral($value)
{
    return str_replace("'", "''", (string) $value);
}

/**
 * Sanitiza campos de texto en un arreglo de registros.
 */
function sanitizeSaintRowFields($rows, $fieldNames)
{
    if (!is_array($rows) || !is_array($fieldNames)) {
        return $rows;
    }

    for ($i = 0; $i < count($rows); $i++) {
        if (!is_array($rows[$i])) {
            continue;
        }

        for ($j = 0; $j < count($fieldNames); $j++) {
            $fieldName = $fieldNames[$j];
            if (array_key_exists($fieldName, $rows[$i])) {
                $rows[$i][$fieldName] = sanitizeSaintText($rows[$i][$fieldName]);
            }
        }
    }

    return $rows;
}

/**
 * Retorna las tablas que no existen en SQL Server.
 */
function getMissingSqlServerTables($sqlServer, $tableNames)
{
    $missing = array();
    if (!is_array($tableNames)) {
        return $missing;
    }

    for ($i = 0; $i < count($tableNames); $i++) {
        $tableName = strtolower(trim((string) $tableNames[$i]));
        if ($tableName === '') {
            continue;
        }

        $exists = $sqlServer->ExistTable($tableName);
        if ($exists !== true) {
            $missing[] = $tableName;
        }
    }

    return $missing;
}

/**
 * Construye un mensaje estandar para tablas faltantes.
 */
function buildMissingSaintTablesMessage($featureName, $tableNames)
{
    $list = implode(', ', $tableNames);
    return "La opcion $featureName requiere tablas no disponibles en SAINT: $list";
}

/**
 * Realiza el login de un usuario.
 * @param mixed $params
 * @return array{data: mixed, message: mixed, status: mixed}
 */
function login($params)
{
    // Toma los valores.
    $companyId = isset($params['companyId']) ? trim((string) $params['companyId']) : '';
    $nickname = isset($params['nickname']) ? trim((string) $params['nickname']) : '';
    $pwd = isset($params['pwd']) ? (string) $params['pwd'] : '';

    // Valida los campos requeridos.
    if ($companyId == '') {
        return getResultObject(false, 'Debe indicar la empresa a la que desea ingresar');
    }

    if ($nickname == '') {
        return getResultObject(false, 'Debe indicar el nombre de usuario');
    }

    if ($pwd == '') {
        return getResultObject(false, 'Debe indicar la contraseña');
    }

    if (!preg_match('/^[A-Za-z0-9_-]+$/', $companyId)) {
        return getResultObject(false, 'Identificador de empresa inválido');
    }

    if (!preg_match('/^[A-Za-z0-9._-]+$/', $nickname)) {
        return getResultObject(false, 'Nombre de usuario inválido');
    }

    $companyIdSql = escapeSqlLiteral($companyId);
    $nicknameSql = escapeSqlLiteral($nickname);

    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Carga el registro de la empresa.
    $sqlCommand = "select t.* from empresa as t where t.id = '$companyIdSql' limit 1;";
    $empresa = $conn->Query($sqlCommand);
    if ($empresa === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }
    if (count($empresa) == 0) {
        $msg = "No se encontró el registro de la empresa";
        $conn->Close();
        return getResultObject(false, $msg);
    }

    // Busca el usuario.
    $sqlCommand = "select t.* from usuarios as t where t.nickname = '$nicknameSql'";
    $usuario = $conn->Query($sqlCommand);

    if ($usuario === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if (count($usuario) == 0) {
        $msg = "El usuario '$nickname' no se encuentra registrado";
        $conn->Close();
        return getResultObject(false, $msg);
    }

    // Calcula el hash del password.
    $pwdHashed = hash("sha3-512", $pwd);

    // Comprueba la contraseña.
    if (hash_equals((string) $usuario[0]['pwd'], $pwdHashed)) {
        // Inicia la sesion del usuario.
        $sessionManager = new SessionManager();
        $session = $sessionManager->StartSession($empresa[0], $usuario[0]);

        // Elimina el password del usuario para no enviarlo en la respuesta.
        unset($session['user']['pwd']);

        $result = getResultObject(true, 'Sesión iniciada con exito...', $session);
    } else {
        $result = getResultObject(false, 'Contraseña invalida');
    }

    // Finaliza la conexion.
    $conn->Close();

    return $result;
}

/**
 * Finaliza la sesión del usuario.
 * @param mixed $params
 * @param mixed $token
 * @return array{data: mixed, message: mixed, status: mixed}
 */
function logout($params, $token)
{
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sessionManager = new SessionManager();
    $sessionManager->CloseSession($token);
    return getResultObject(true, 'Sesión finalizada');
}

/**
 * Verifica si el usuario está logueado.
 */
function isLoggedIn($params, $token)
{
    $sessionManager = new SessionManager();
    $data['loggedIn'] = $sessionManager->isActive($token);
    return getResultObject(true, '', $data);
}

/**
 * Carga el registro de la empresa.
 * @param array $params
 * @return array
 */
function empresaLoad($params)
{
    // Si se especifica un id, carga el registro de la empresa con ese id.
    $id = isset($params['id']) ? trim((string) $params['id']) : '';

    if ($id !== '' && !preg_match('/^[A-Za-z0-9_-]+$/', $id)) {
        return getResultObject(false, 'Identificador de empresa inválido');
    }

    $idSql = escapeSqlLiteral($id);

    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Establece el comando.
    $sqlCommand = "select t.* from empresa as t";
    if ($id != '') {
        $sqlCommand .= " where t.id = '$idSql'";
    }
    $sqlCommand .= " order by t.nombre;";

    // Ejecuta el comando.
    $empresa = $conn->Query($sqlCommand);

    if ($empresa === false) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if ($id != '') {
        if (count($empresa) == 0) {
            $conn->Close();
            return getResultObject(false, 'No se encontró el registro de la empresa');
        }
        $empresa = $empresa[0];
    }

    $conn->Close();

    return getResultObject(true, '', $empresa);
}

/**
 * Guarda los datos de la empresa (solo actualización).
 */
function empresaSave($jsonParams)
{
    $id = $jsonParams['id'];
    $rif = $jsonParams['rif'];
    $nombre = $jsonParams['nombre'];
    $direccion = $jsonParams['direccion'];
    $telefono1 = $jsonParams['telefono1'];
    $telefono2 = $jsonParams['telefono2'];
    $email = $jsonParams['email'];

    if ($rif == '') {
        return getResultObject(false, 'Debe indicar el RIF de la empresa');
    }
    if ($nombre == '') {
        return getResultObject(false, 'Debe indicar el nombre de la empresa');
    }
    if ($id == '') {
        return getResultObject(false, 'Debe indicar el código de la empresa');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "update empresa set rif = '$rif', nombre = '$nombre', direccion = '$direccion', telefono1 = '$telefono1', telefono2 = '$telefono2', email = '$email' where id = '$id'";

    if ($conn->Query($sqlCommand) === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    $conn->Close();
    $data['id'] = $id;
    return getResultObject(true, 'Registro guardado con exito', $data);
}

/**
 * Carga los usuarios registrados o busca con un texto en el nombre.
 */
function usuariosSearch($jsonParams)
{
    $text = isset($jsonParams['text']) ? $jsonParams['text'] : '';

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "select t.* from usuarios as t";
    if ($text != '') {
        $sqlCommand .= " where t.nombre like '%$text%' or t.nickname like '%$text%'";
    }
    $sqlCommand .= " order by t.nombre";
    $r = $conn->Query($sqlCommand);

    if ($r === false) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $conn->Close();
    return getResultObject(true, '', $r);
}

/**
 * Carga un usuario.
 */
function usuariosLoad($jsonParams)
{
    $id = isset($jsonParams['id']) ? trim((string) $jsonParams['id']) : '';

    if ($id !== '' && !preg_match('/^[A-Za-z0-9_-]+$/', $id)) {
        return getResultObject(false, 'Identificador de usuario inválido');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "select t.* from usuarios as t";
    if ($id != '') {
        $sqlCommand .= " where t.id = '$id'";
    }
    $sqlCommand .= " order by t.nombre";

    $r = $conn->Query($sqlCommand);

    if ($r === false) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if ($id != '') {
        if (count($r) == 0) {
            $conn->Close();
            return getResultObject(false, 'No se encontró el registro del usuario');
        }
        $r = $r[0];
    }

    $conn->Close();
    return getResultObject(true, '', $r);
}

/**
 * Guarda un usuario (crea o actualiza).
 */
function usuariosSave($jsonParams, $token)
{
    $id = $jsonParams['id'];
    $nickname = $jsonParams['nickname'];
    $nombre = $jsonParams['nombre'];
    $cargo = $jsonParams['cargo'];
    $email = $jsonParams['email'];
    $admin = $jsonParams['admin'];
    $changepwd = $jsonParams['changepwd'];

    if ($nickname == '') {
        return getResultObject(false, 'Debe indicar un nombre de usuario');
    }
    if ($nombre == '') {
        return getResultObject(false, 'Debe indicar el nombre del usuario');
    }
    if ($cargo == '') {
        return getResultObject(false, 'Debe indicar el cargo del usuario');
    }
    if ($email == '') {
        return getResultObject(false, 'Debe indicar el correo electronico del usuario');
    }

    // No se puede agregar un usuario admin.
    if ($id == '' && $nickname == 'admin') {
        return getResultObject(false, 'No se puede agregar un usuario llamado admin');
    }

    // No se pueden eliminar los privilegios del usuario admin.
    if ($id != '' && $nickname == 'admin' && $admin != '1') {
        return getResultObject(false, 'No se pueden quitar los privilegios de administrativos al usuario administrador');
    }

    // Solo un administrador puede cambiar el rol de administrador.
    $sessionManager = new SessionManager();
    $session = $sessionManager->getSession($token);
    if ($session === null) {
        return getResultObject(false, 'Sesión inválida');
    }

    $sessionUser = $session['user'];
    $isAdmin = ($sessionUser['nickname'] == 'admin' || $sessionUser['admin'] == '1');

    if (!$isAdmin && $admin == '1') {
        return getResultObject(false, 'No tiene permisos para asignar privilegios de administrador');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (!$conn->BeginTransaction()) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Valida que no exista otro usuario con el mismo nombre.
    $sqlCommand = "select t.* from usuarios as t where t.nickname = '$nickname'";
    if ($id != '') {
        $sqlCommand .= " and t.id <> '$id'";
    }
    $result = $conn->Query($sqlCommand);

    if ($result === false) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (count($result) > 0) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, 'Ya existe un usuario con este mismo nickname');
    }

    if ($id == '') {
        $sqlCommand = "select t.id from usuarios as t order by t.id desc limit 1;";
        $result = $conn->Query($sqlCommand);

        if ($result === false) {
            $error = $conn->GetErrorMessage();
            $conn->RollbackTransaction();
            $conn->Close();
            return getResultObject(false, $error);
        }

        if (count($result) == 0) {
            $id = 1;
        } else {
            $id = intval($result[0]['id']) + 1;
        }

        $sqlCommand = "insert into usuarios (id, nickname, nombre, cargo, email, admin, changepwd) values ('$id', '$nickname', '$nombre', '$cargo', '$email', '$admin', '$changepwd');";
    } else {
        $sqlCommand = "update usuarios set nickname = '$nickname', nombre = '$nombre', cargo = '$cargo', email = '$email', admin = '$admin', changepwd = '$changepwd' where id = '$id'";
    }

    if ($conn->Query($sqlCommand) === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if ($conn->CommitTransaction() === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    $conn->Close();
    $data['id'] = $id;
    return getResultObject(true, 'Registro guardado con exito', $data);
}

/**
 * Elimina un usuario.
 */
function usuariosDelete($jsonParams)
{
    $id = $jsonParams['id'];
    $nickname = $jsonParams['nickname'];

    if (!isset($id) || $id == '') {
        return getResultObject(false, 'Sin codigo de registro');
    }

    if ($nickname == 'admin') {
        return getResultObject(false, 'No se puede eliminar el usuario administrador');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "delete from usuarios where id = '$id'";
    if ($conn->Query($sqlCommand) === false) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $conn->Close();
    return getResultObject(true, 'Registro eliminado con exito');
}

/**
 * Establece o cambia la contraseña de un usuario.
 */
function usuariosSetPassword($jsonParams, $token)
{
    $id = isset($jsonParams['id']) ? $jsonParams['id'] : '';
    $currentPwd = isset($jsonParams['currentPwd']) ? $jsonParams['currentPwd'] : '';
    $newPwd = isset($jsonParams['newPwd']) ? $jsonParams['newPwd'] : '';
    $verifyPwd = isset($jsonParams['verifyPwd']) ? $jsonParams['verifyPwd'] : '';

    if ($id == '') {
        return getResultObject(false, 'No se estableció el id del usuario');
    }

    $sessionManager = new SessionManager();
    $session = $sessionManager->getSession($token);
    if ($session === null) {
        return getResultObject(false, 'Sesión inválida');
    }

    $sessionUser = $session['user'];
    $isAdmin = ($sessionUser['nickname'] == 'admin' || $sessionUser['admin'] == '1');

    if (!$isAdmin && $id != $sessionUser['id']) {
        return getResultObject(false, 'Solo puede establecer o cambiar su propia contraseña');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (!$conn->BeginTransaction()) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "select t.* from usuarios as t where t.id = '$id'";
    $cursor = $conn->Query($sqlCommand);

    if ($cursor === false) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (count($cursor) == 0) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, 'No se encuentra el registro del usuario');
    }

    $cursor = $cursor[0];

    if (!$isAdmin) {
        $currentPwdHashed = hash("sha3-512", $currentPwd);
        if ($currentPwdHashed != $cursor['pwd']) {
            $conn->RollbackTransaction();
            $conn->Close();
            return getResultObject(false, 'Contraseña actual incorrecta');
        }
    }

    if ($newPwd == '') {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, 'Debe indicar la nueva contraseña del usuario');
    }
    if ($newPwd != $verifyPwd) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, 'La nueva contraseña no coincide con la confirmación');
    }

    $newPwdHashed = hash("sha3-512", $newPwd);

    $sqlCommand = "update usuarios set pwd = '$newPwdHashed' where id = '$id'";

    if ($conn->Query($sqlCommand) === false) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (!$conn->CommitTransaction()) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $conn->Close();

    return getResultObject(true, 'Contraseña actualizada con exito');
}

/**
 * saintProductosLoad: Carga uno o todos los productos registrados en el sistema.
 */
function saintProductosLoad($jsonParams)
{
    $id = isset($jsonParams['id']) ? $jsonParams['id'] : '';

    // Conecta con la base de datos.
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $conn = new SqlServerDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $codigoPesos = '1PC';
    $codigoDolar = '6USD';

    $sqlCommand =
        "select
				p.codprod as codprod,
				p.refere as codbarra,
				p.descrip as descrip,
				p.precio1 as precio1bs,
				p.precio2 as precio2bs,
				p.precio3 as precio3bs
			from
				saprod as p";

    // Si hay un id lo agrega la condicion.
    if ($id != '') {
        $sqlCommand .= "
			where
				p.codprod = '$id' or
				p.refere = '$id' or
				charindex('$id', p.descrip) > 0";
    }

    // Realiza la busqueda del producto por codigo de producto o codigo de barra.
    $result = $conn->Query($sqlCommand);

    if ($result === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    // Si no obtuvo algun resultado.
    if (count($result) == 0) {
        $conn->Close();
        return getResultObject(false, 'Produto no encontrado');
    }

    // Busca las tasas de cambio en pesos colombianos.
    $sqlCommand =
        "select
				t.monto,
				t.tipotra,
				t.impuestod
			from
				satarj as t
			where
				t.codtarj = '$codigoPesos'";
    $resultCol = $conn->Query($sqlCommand);

    if ($resultCol === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if (count($resultCol) == 0) {
        $tasaCol = 0;
        $tipoOper = 1;
        $tasaIGTF = 0;
    } else {
        $resultCol = $resultCol[0];
        $tasaCol = floatval($resultCol['monto']);
        $tipoOper = intval($resultCol['tipotra']);
        $tasaIGTF = floatval($resultCol['impuestod']);
    }

    // Agrega los campos para los pesos colombianos.
    for ($i = 0; $i < count($result); $i++) {
        switch ($tipoOper) {
            case 0:
                $precio1Col = floatval($result[$i]['precio1bs']) / $tasaCol;
                $igtf = ($precio1Col * $tasaIGTF) / 100;
                $precio1ColIGTF = $precio1Col + $igtf;

                $precio2Col = floatval($result[$i]['precio2bs']) / $tasaCol;
                $igtf = ($precio2Col * $tasaIGTF) / 100;
                $precio2ColIGTF = $precio2Col + $igtf;

                $precio3Col = floatval($result[$i]['precio3bs']) / $tasaCol;
                $igtf = ($precio3Col * $tasaIGTF) / 100;
                $precio3ColIGTF = $precio3Col + $igtf;
                break;
            case 1:
                $precio1Col = floatval($result[$i]['precio1bs']) * $tasaCol;
                $igtf = ($precio1Col * $tasaIGTF) / 100;
                $precio1ColIGTF = $precio1Col + $igtf;

                $precio2Col = floatval($result[$i]['precio2bs']) * $tasaCol;
                $igtf = ($precio2Col * $tasaIGTF) / 100;
                $precio2ColIGTF = $precio2Col + $igtf;

                $precio3Col = floatval($result[$i]['precio3bs']) * $tasaCol;
                $igtf = ($precio3Col * $tasaIGTF) / 100;
                $precio3ColIGTF = $precio3Col + $igtf;
                break;
            default:
                $precio1Col = 0;
                $precio1ColIGTF = 0;
                $precio2Col = 0;
                $precio2ColIGTF = 0;
                $precio3Col = 0;
                $precio3ColIGTF = 0;
                break;
        }
        $result[$i]['precio1col'] = $precio1Col;
        $result[$i]['precio1coligtf'] = $precio1ColIGTF;
        $result[$i]['precio2col'] = $precio2Col;
        $result[$i]['precio2coligtf'] = $precio2ColIGTF;
        $result[$i]['precio3col'] = $precio3Col;
        $result[$i]['precio3coligtf'] = $precio3ColIGTF;
    }

    // Busca las tasas de cambio en dolares americanos.
    $sqlCommand =
        "select
				t.monto,
				t.tipotra,
				t.impuestod
			from
				satarj as t
			where
				t.codtarj = '$codigoDolar'";
    $resultUsd = $conn->Query($sqlCommand);

    if ($resultUsd === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if (count($resultUsd) == 0) {
        $tasaUsd = 0;
        $tipoOper = 1;
        $tasaIGTF = 0;
    } else {
        $resultUsd = $resultUsd[0];
        $tasaUsd = floatval($resultUsd['monto']);
        $tipoOper = intval($resultUsd['tipotra']);
        $tasaIGTF = floatval($resultUsd['impuestod']);
    }

    // Agrega los campos para los dolares americanos.
    for ($i = 0; $i < count($result); $i++) {
        switch ($tipoOper) {
            case 0:
                $precio1Usd = floatval($result[$i]['precio1bs']) / $tasaUsd;
                $igtf = ($precio1Usd * $tasaIGTF) / 100;
                $precio1UsdIGTF = $precio1Usd + $igtf;

                $precio2Usd = floatval($result[$i]['precio2bs']) / $tasaUsd;
                $igtf = ($precio2Usd * $tasaIGTF) / 100;
                $precio2UsdIGTF = $precio2Usd + $igtf;

                $precio3Usd = floatval($result[$i]['precio3bs']) / $tasaUsd;
                $igtf = ($precio3Usd * $tasaIGTF) / 100;
                $precio3UsdIGTF = $precio3Usd + $igtf;
                break;
            case 1:
                $precio1Usd = floatval($result[$i]['precio1bs']) * $tasaUsd;
                $igtf = ($precio1Usd * $tasaIGTF) / 100;
                $precio1UsdIGTF = $precio1Usd + $igtf;

                $precio2Usd = floatval($result[$i]['precio2bs']) * $tasaUsd;
                $igtf = ($precio2Usd * $tasaIGTF) / 100;
                $precio2UsdIGTF = $precio2Usd + $igtf;

                $precio3Usd = floatval($result[$i]['precio3bs']) * $tasaUsd;
                $igtf = ($precio3Usd * $tasaIGTF) / 100;
                $precio3UsdIGTF = $precio3Usd + $igtf;
                break;
            default:
                $precio1Usd = 0;
                $precio1UsdIGTF = 0;
                $precio2Usd = 0;
                $precio2UsdIGTF = 0;
                $precio3Usd = 0;
                $precio3UsdIGTF = 0;
                break;
        }
        $result[$i]['precio1usd'] = $precio1Usd;
        $result[$i]['precio1usdigtf'] = $precio1UsdIGTF;
        $result[$i]['precio2usd'] = $precio2Usd;
        $result[$i]['precio2usdigtf'] = $precio2UsdIGTF;
        $result[$i]['precio3usd'] = $precio3Usd;
        $result[$i]['precio3usdigtf'] = $precio3UsdIGTF;
    }

    $conn->Close();

    if ($id != '') {
        if (count($result) == 0) {
            return getResultObject(false, 'No se encontró el registro del producto');
        }
        $result = $result[0];
    }

    return getResultObject(true, '', $result);
}

/**
 * Carga la lista de usuarios saint.
 * @return array
 */
function saintUsuariosLoad()
{
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select
				ssusrs.codusua as codigo,
				ssusrs.descrip as nombre
			from
				ssusrs
			order by
				ssusrs.descrip";

    $result = $sqlServer->Query($sqlCommand);

    $sqlServer->Close();

    return getResultObject(true, '', $result);
}

/**
 * Reporte de ventas por periodo
 * @param array $params
 * @return array
 */
function saintVentasPorPeriodo($params)
{
    // Toma los parametros.
    $desde = $params['desde'];
    $hasta = $params['hasta'];
    $usuario = $params['usuario'];
    $precio = $params['precio'];
    $moneda = isset($params['moneda']) ? $params['moneda'] : 'BS';
    $where = "(d.tipofac = 'A' or d.tipofac = 'B')";
    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    // Agrega las condiciones de la consulta.
    if ($desde != '') {
        if ($desdeSql !== false) {
            $where .= " and d.fechae >= '$desdeSql 00:00:00'";
        } else {
            $where .= " and convert(date, d.fechae) >= '$desde'";
        }
    }

    if ($hasta != '') {
        if ($hastaSql !== false) {
            // Equivale a CONVERT(date, d.fechae) <= '$hastaSql' sin aplicar funciones a la columna.
            $where .= " and d.fechae < dateadd(day, 1, '$hastaSql')";
        } else {
            $where .= " and convert(date, d.fechae) <= '$hasta'";
        }
    }

    if ($usuario != '0') {
        $where .= " and codusua = '$usuario'";
    }

    if ($precio != '0') {
        $where .= " and d.tipopvp = '$precio'";
    }

    $sqlCommand =
        "select
				convert(date, d.fechae) as fecha,
				iif(d.tipofac = 'A', d.numerod, d.onumero) as numero,
				d.tipofac,
				iif(d.tipofac = 'A', (select t.descrip from safact as t where t.numerod = d.numerod and t.tipofac = 'A'), '') as nomcli,
				d.cantidad,
				d.precio,
				round(d.cantidad * d.precio, 2) as total,
				d.coditem,
				d.descrip1 as desitem,
				d.tipopvp
			from
				saitemfac as d
			where
				$where
			order by
				numero,
				d.tipofac";

    // Realiza la consulta.
    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    // Obtener tasas de cambio por fecha si se selecciono otra moneda
    $mapTasa = [];
    $tasaActual = null;
    if ($moneda !== 'BS') {
        $codtarj = $moneda === 'COP' ? '1PC' : '6USD';

        $whereTasa = '1 = 1';
        if ($desdeSql !== false) {
            $whereTasa .= " and p.fechae >= '$desdeSql 00:00:00'";
        }
        if ($hastaSql !== false) {
            $whereTasa .= " and p.fechae < dateadd(day, 1, '$hastaSql')";
        }

        $sqlTasas = "
            select
                convert(date, p.fechae) as fecha,
                avg(p.factor) as factor,
                max(p.tipotra) as tipotra
            from saipavta as p
            where p.codtarj = '$codtarj' and $whereTasa
            group by convert(date, p.fechae)";

        $tasas = $sqlServer->Query($sqlTasas);
        if ($tasas !== false) {
            foreach ($tasas as $row) {
                $key = $row['fecha'];
                if ($key instanceof DateTimeInterface) {
                    $key = $key->format('Y-m-d');
                } else {
                    $key = substr((string) $key, 0, 10);
                }
                $mapTasa[$key] = [
                    'factor' => floatval($row['factor']),
                    'tipotra' => intval($row['tipotra']),
                ];
            }
        }

        ksort($mapTasa);
        $fechasTasa = array_keys($mapTasa);

        // Tasa vigente desde satarj como ultimo recurso
        $sqlSatarj = "
            select t.monto, t.tipotra
            from satarj as t
            where t.codtarj = '$codtarj'";
        $resultSatarj = $sqlServer->Query($sqlSatarj);
        if ($resultSatarj !== false && count($resultSatarj) > 0) {
            $tasaActual = [
                'factor' => floatval($resultSatarj[0]['monto']),
                'tipotra' => intval($resultSatarj[0]['tipotra']),
            ];
        }
    }

    $sqlServer->Close();

    // Aplicar conversion de moneda
    if ($moneda !== 'BS') {
        for ($i = 0; $i < count($result); $i++) {
            $fecha = $result[$i]['fecha'];
            if ($fecha instanceof DateTimeInterface) {
                $fecha = $fecha->format('Y-m-d');
            } else {
                $fecha = substr((string) $fecha, 0, 10);
            }

            $tasaInfo = null;
            $fallbackFlag = null;

            // 1. Tasa exacta de saipavta para esta fecha
            if (isset($mapTasa[$fecha])) {
                $tasaInfo = $mapTasa[$fecha];
            }

            // 2. Ultima tasa procesada anterior a esta fecha
            if ($tasaInfo === null && count($fechasTasa) > 0) {
                foreach (array_reverse($fechasTasa) as $fechaTasa) {
                    if ($fechaTasa <= $fecha) {
                        $tasaInfo = $mapTasa[$fechaTasa];
                        $fallbackFlag = 'ultima_tasa';
                        break;
                    }
                }
            }

            // 3. Tasa vigente de satarj como ultimo recurso
            if ($tasaInfo === null && $tasaActual !== null) {
                $tasaInfo = $tasaActual;
                $fallbackFlag = 'tasa_del_dia';
            }

            // 4. Sin tasa disponible
            if ($tasaInfo === null) {
                $result[$i]['precio'] = 0;
                $result[$i]['total'] = 0;
                $result[$i]['_usaTasaFallback'] = 'sin_tasa';
            } else {
                $tasa = $tasaInfo['factor'];
                $tipotra = $tasaInfo['tipotra'];

                if ($tasa > 0) {
                    if ($tipotra === 0) {
                        $result[$i]['precio'] = round(floatval($result[$i]['precio']) / $tasa, 2);
                        $result[$i]['total'] = round(floatval($result[$i]['total']) / $tasa, 2);
                    } else {
                        $result[$i]['precio'] = round(floatval($result[$i]['precio']) * $tasa, 2);
                        $result[$i]['total'] = round(floatval($result[$i]['total']) * $tasa, 2);
                    }
                    $result[$i]['_usaTasaFallback'] = $fallbackFlag;
                } else {
                    $result[$i]['precio'] = 0;
                    $result[$i]['total'] = 0;
                    $result[$i]['_usaTasaFallback'] = 'sin_tasa';
                }
            }
        }
    }

    return getResultObject(true, '', $result);
}

/**
 * Genera el reporte consolidado de ventas por dia.
 * @param array $params
 * @return array
 */
function saintVentasConsolidado($params)
{
    $desde = $params['desde'];
    $hasta = $params['hasta'];

    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    if ($desdeSql === false || $hastaSql === false) {
        return getResultObject(false, 'Formato de fecha inválido');
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    // Asumimos que fechae es DATETIME. Usamos >= 'YYYY-MM-DD 00:00:00'
    $whereSafact = "1 = 1";
    if ($desdeSql != '') {
        $whereSafact .= " AND t.fechae >= '$desdeSql 00:00:00'";
    }
    if ($hastaSql != '') {
        $whereSafact .= " AND t.fechae <= '$hastaSql 23:59:59'";
    }

    $whereDetalle = "d.tipofac = 'A'";
    if ($desdeSql != '') {
        $whereDetalle .= " AND d.fechae >= '$desdeSql 00:00:00'";
    }
    if ($hastaSql != '') {
        $whereDetalle .= " AND d.fechae <= '$hastaSql 23:59:59'";
    }

    // Esta versión evita joins y subconsultas costosas; arma el resultado diario en PHP.
    $sqlTotales = "
        SELECT
            CAST(t.fechae AS DATE) as fecha,
            SUM(t.monto) as totalbs,
            SUM(t.impuestod) as igtfbs,
            SUM(t.monto + t.impuestod) as totalbsigtf,
            MAX(t.factor) as factor
        FROM safact t
        WHERE $whereSafact
        GROUP BY CAST(t.fechae AS DATE)
        ORDER BY fecha";

    $totalesPorDia = $sqlServer->Query($sqlTotales);
    if ($totalesPorDia === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlPrecios = "
        SELECT
            CAST(d.fechae AS DATE) as fecha,
            SUM(CASE WHEN d.tipopvp = '1' THEN ROUND(d.cantidad * d.precio, 2) ELSE 0 END) as precio1,
            SUM(CASE WHEN d.tipopvp = '2' THEN ROUND(d.cantidad * d.precio, 2) ELSE 0 END) as precio2,
            SUM(CASE WHEN d.tipopvp = '3' THEN ROUND(d.cantidad * d.precio, 2) ELSE 0 END) as precio3,
            SUM(CASE WHEN d.esexento = '0' THEN ISNULL(d.mtotax, 0) ELSE 0 END) as montoiva
        FROM saitemfac d
        WHERE $whereDetalle
        GROUP BY CAST(d.fechae AS DATE)
        ORDER BY fecha";

    $preciosPorDia = $sqlServer->Query($sqlPrecios);
    if ($preciosPorDia === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $buildDateKey = function ($value) {
        if ($value instanceof DateTimeInterface) {
            return $value->format('Y-m-d');
        }

        if (is_array($value) && isset($value['date'])) {
            return substr((string) $value['date'], 0, 10);
        }

        return substr((string) $value, 0, 10);
    };

    $preciosByFecha = array();
    for ($i = 0; $i < count($preciosPorDia); $i++) {
        $key = $buildDateKey($preciosPorDia[$i]['fecha']);
        $preciosByFecha[$key] = $preciosPorDia[$i];
    }

    $result = array();
    for ($i = 0; $i < count($totalesPorDia); $i++) {
        $row = $totalesPorDia[$i];
        $key = $buildDateKey($row['fecha']);
        $precios = isset($preciosByFecha[$key]) ? $preciosByFecha[$key] : array();

        $result[] = array(
            'fecha' => $row['fecha'],
            'precio1' => floatval(isset($precios['precio1']) ? $precios['precio1'] : 0),
            'precio2' => floatval(isset($precios['precio2']) ? $precios['precio2'] : 0),
            'precio3' => floatval(isset($precios['precio3']) ? $precios['precio3'] : 0),
            'montoiva' => floatval(isset($precios['montoiva']) ? $precios['montoiva'] : 0),
            'totalbs' => floatval(isset($row['totalbs']) ? $row['totalbs'] : 0),
            'igtfbs' => floatval(isset($row['igtfbs']) ? $row['igtfbs'] : 0),
            'totalbsigtf' => floatval(isset($row['totalbsigtf']) ? $row['totalbsigtf'] : 0),
            'factor' => floatval(isset($row['factor']) ? $row['factor'] : 0),
        );
    }

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();

    return getResultObject(true, '', $result);
}

/**
 * saintMayorRotacion: Genera el reporte de los productos de mayor rotación en un periodo.
 * @param array $params
 */
function saintMayorRotacion($params)
{
    $desde = $params['desde'];
    $hasta = $params['hasta'];
    $cantidad = isset($params['cantidad']) ? $params['cantidad'] : 5;
    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    if ($desdeSql !== false) {
        $whereDesde = "d.FechaE >= '$desdeSql 00:00:00'";
    } else {
        $whereDesde = "CONVERT(date, d.FechaE) >= CONVERT(date, '$desde')";
    }

    if ($hastaSql !== false) {
        // Equivale a CONVERT(date, d.FechaE) <= '$hastaSql' sin convertir la columna.
        $whereHasta = "d.FechaE < DATEADD(day, 1, '$hastaSql')";
    } else {
        $whereHasta = "CONVERT(date, d.FechaE) <= CONVERT(date, '$hasta')";
    }

    $sqlCommand = "
        SELECT TOP $cantidad
        d.CodItem AS coditem,
        d.Descrip1 AS descrip,
        SUM(d.Cantidad) AS cantidad_total
    FROM 
        dbo.SAITEMFAC AS d
    WHERE 
        d.EsServ = 0 
        AND $whereDesde
        AND $whereHasta
    GROUP BY 
        d.CodItem,
        d.Descrip1
    ORDER BY 
        cantidad_total DESC;";

    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();

    return getResultObject(true, '', $result);
}

/**
 * saintVentasProducto: Genera el reporte de ventas por producto en un periodo.
 * @param array $params
 */
function saintVentasProducto($params)
{
    $desde = $params['desde'];
    $hasta = $params['hasta'];
    $precio = $params['precio'];
    $codprod = $params['codprod'];
    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    // --- OPTIMIZACIÓN DE FILTROS ---
    $where = '';
    // Comparamos directamente contra la columna sin CONVERT
    if ($desde != '') {
        if ($desdeSql !== false) {
            $where .= " and d.fechae >= '$desdeSql 00:00:00'";
        } else {
            $where .= " and d.fechae >= '$desde 00:00:00'";
        }
    }

    if ($hasta != '') {
        if ($hastaSql !== false) {
            $where .= " and d.fechae <= '$hastaSql 23:59:59'";
        } else {
            $where .= " and d.fechae <= '$hasta 23:59:59'";
        }
    }

    if ($precio != '0') {
        $where .= " and d.tipopvp = '$precio'";
    }

    if ($codprod != '') {
        $where .= " and d.coditem = '$codprod'";
    }

    $sqlCommand = "
        WITH FacturasAgrupadas AS (
            SELECT
                d.coditem,
                d.descrip1,
                SUM(d.cantidad) AS cantidad,
                d.precio,
                d.tipopvp,
                -- Agrupamos por la fecha pura para el JOIN posterior
                CAST(d.fechae AS DATE) as fecha_corta 
            FROM dbo.saitemfac AS d
            WHERE d.tipofac = 'A' 
                $where
                AND NOT EXISTS (
                    SELECT 1 
                    FROM dbo.saitemfac AS x 
                    WHERE x.tipofac = 'B' 
                        AND x.onumero = d.numerod 
                )
            GROUP BY
                d.coditem,
                d.descrip1,
                d.precio,
                d.tipopvp,
                CAST(d.fechae AS DATE)
        )
        SELECT
            f.coditem,
            f.descrip1 AS desitem,
            SUM(f.cantidad) AS cantidad,
            f.precio,
            ROUND(SUM(f.cantidad * f.precio), 2) AS total,
            f.tipopvp,
            ROUND(SUM(
                CASE 
                    WHEN p.factor IS NULL OR p.factor = 0 THEN 0
                    ELSE (f.cantidad * f.precio) / p.factor
                END
            ), 2) AS totalusd
        FROM FacturasAgrupadas AS f
        OUTER APPLY (
            -- Optimizamos la búsqueda del factor usando la fecha ya convertida en el CTE
            SELECT TOP 1 p.factor 
            FROM dbo.saipavta AS p 
            WHERE p.codtarj = '6USD' 
                -- Aquí comparamos DATE contra DATE, es más eficiente que CAST en cada línea
                AND CAST(p.fechae AS DATE) = f.fecha_corta
        ) AS p
        GROUP BY
            f.coditem,
            f.descrip1,
            f.precio,
            f.tipopvp
        ORDER BY
            f.descrip1,
            f.tipopvp;";

    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Datos para el cierre de caja desde Saint.
 * @param array $params
 * @return array
 */
function saintCierreCajaLoad($params)
{
    // Toma los parametros.
    $fecha = $params['fecha'];
    $codusua = $params['codusua'];
    $fechaSql = normalizeDate($fecha);

    if ($fecha == '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua == '') {
        return getResultObject(false, 'Debe indicar la caja que desea cerrar');
    }

    $fechaQuery = ($fechaSql !== false) ? $fechaSql : $fecha;

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "DECLARE @Fecha DATE = '$fechaQuery';
		DECLARE @CodUsua VARCHAR(50) = '$codusua';

		WITH PaymentsAgg AS (
		SELECT CodSucu, TipoFac, NumeroD, COALESCE(CodTarj,'') AS CodTarj, TipoTra, Factor,
				SUM(Monto) AS TotalMonto_Payments
		FROM saiverdb.dbo.SAIPAVTA
		GROUP BY CodSucu, TipoFac, NumeroD, COALESCE(CodTarj,''), TipoTra, Factor
		),
		InvoicePaymentsTotal AS (
		SELECT CodSucu, TipoFac, NumeroD, SUM(TotalMonto_Payments) AS InvoiceTotalPayments
		FROM PaymentsAgg
		GROUP BY CodSucu, TipoFac, NumeroD
		)
		SELECT p.codtarj,
			p.tipotra,
			f.codusua,
			COUNT(DISTINCT f.NumeroD) AS totalfacturas,
			SUM(f.CancelE) AS totalefectivo,
			SUM(f.CancelT) AS totaltransferencias,
			p.Factor AS tasa
		FROM PaymentsAgg p
		JOIN saiverdb.dbo.SAFACT f
		ON p.NumeroD = f.NumeroD
		AND p.CodSucu = f.CodSucu
		AND p.TipoFac = f.TipoFac
		JOIN InvoicePaymentsTotal ipt
		ON p.CodSucu = ipt.CodSucu
		AND p.TipoFac = ipt.TipoFac
		AND p.NumeroD = ipt.NumeroD
		WHERE f.TipoFac = 'A'
		AND NOT EXISTS (
			SELECT 1
			FROM saiverdb.dbo.SAITEMFAC x
			WHERE x.TipoFac = 'B'
			AND COALESCE(x.ONumero,'') = f.NumeroD
        )
        AND f.FechaT >= @Fecha
        AND f.FechaT < DATEADD(day, 1, @Fecha)
		AND f.CodUsua = @CodUsua
		GROUP BY p.CodTarj, p.TipoTra, f.CodUsua, p.Factor
		ORDER BY p.CodTarj, p.TipoTra, f.CodUsua, p.Factor;";

    // Realiza la consulta.
    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();

    return getResultObject(true, '', $result);
}

/**
 * Datos del cierre de caja MySql.
 * @param mixed $params
 * @return array
 */
function mySqlCierreCajaLoad($params)
{
    // Toma los parametros.
    $fecha = $params['fecha'];
    $codusua = $params['codusua'];

    if ($fecha == '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua == '') {
        return getResultObject(false, 'Debe indicar el usuario del cierre de caja');
    }

    // Conecta con el servidor e inicia una transaccion.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Busca el cierre de caja para la fecha y el usuario dado.
    $sqlCommand = "select t.* from cierrecaja as t where t.fecha = '$fecha' and t.codusua = '$codusua'";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $id = count($result) > 0 ? $result[0]['id'] : '';

    // Busca el detalle del grid 1.
    if ($id != '') {
        $sqlCommand = "select t.* from cierrecajadet1 as t where t.idparent = '" . $id . "'";
        $resultDetalle1 = $mySql->Query($sqlCommand);
        if ($resultDetalle1 === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }
        $grid1 = $resultDetalle1;
    } else {
        $grid1 = [];
    }

    // Busca el detalle del grid 2.
    if ($id != '') {
        $sqlCommand = "select t.* from cierrecajadet2 as t where t.idparent = '" . $id . "'";
        $resultDetalle2 = $mySql->Query($sqlCommand);
        if ($resultDetalle2 === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }
        $grid2 = $resultDetalle2;
    } else {
        $grid2 = [];
    }

    // Termina la conexion con el servidor.
    $mySql->Close();

    $data = array(
        'r' => count($result) > 0 ? $result[0] : null,
        'grid1' => $grid1,
        'grid2' => $grid2
    );

    return getResultObject(true, '', $data);
}

/**
 * Cierra un documento de cierre de caja si no presenta diferencias.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaCloseDocument($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $grid1 = isset($params['grid1']) && is_array($params['grid1']) ? $params['grid1'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));

    if ($idCabecera === '') {
        return getResultObject(false, 'Debe indicar el documento de cierre de caja');
    }

    if ($fecha === '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';
    $idparent = ensureCierreCabeceraId($mySql, $idCabecera, $fecha, $codusua, $errorMessage, false);
    if ($idparent === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    if (!syncCierreCajaDetalle1($mySql, $idparent, $grid1, $errorMessage)) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idparentSql = escapeSqlLiteral($idparent);

    $sqlCommand = "select t.cerrado from cierrecaja as t where t.id = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro el documento de cierre de caja');
    }

    if (strval($result[0]['cerrado'] ?? '0') === '1') {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'El documento ya se encuentra cerrado');
    }

    // Recalcula recibido/diferencia con fuente de verdad en det2 para evitar cierres inconsistentes.
    $sqlCommand = "select d1.codtarj, round(coalesce(d1.total, 0), 2) as total, round(coalesce(sum(d2.monto), 0), 2) as recibido from cierrecajadet1 as d1 left join cierrecajadet2 as d2 on d2.idparent = d1.idparent and d2.codtarj = d1.codtarj where d1.idparent = '$idparentSql' group by d1.codtarj, d1.total";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $hasDifferences = false;
    foreach ($result as $row) {
        $codtarj = trim((string) ($row['codtarj'] ?? ''));
        if ($codtarj === '') {
            continue;
        }

        $total = round(floatval($row['total'] ?? 0), 2);
        $recibido = round(floatval($row['recibido'] ?? 0), 2);
        $diferencia = round($total - $recibido, 2);

        $codtarjSql = escapeSqlLiteral($codtarj);
        $recibidoSql = number_format($recibido, 2, '.', '');
        $diferenciaSql = number_format($diferencia, 2, '.', '');
        $sqlCommand = "update cierrecajadet1 set recibido = '$recibidoSql', diferencia = '$diferenciaSql' where idparent = '$idparentSql' and codtarj = '$codtarjSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        if (abs($diferencia) > 0.009) {
            $hasDifferences = true;
        }
    }

    // Si existe un codtarj en det2 sin su par en det1, tambien se considera diferencia.
    $sqlCommand = "select d2.codtarj, round(coalesce(sum(d2.monto), 0), 2) as recibido from cierrecajadet2 as d2 left join cierrecajadet1 as d1 on d1.idparent = d2.idparent and d1.codtarj = d2.codtarj where d2.idparent = '$idparentSql' and d1.id is null group by d2.codtarj";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (!$hasDifferences) {
        foreach ($result as $row) {
            $recibido = round(floatval($row['recibido'] ?? 0), 2);
            if (abs($recibido) > 0.009) {
                $hasDifferences = true;
                break;
            }
        }
    }

    if ($hasDifferences) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'Hasta que el documento no tenga diferencias no se puede cerrar');
    }

    $sqlCommand = "update cierrecaja set cerrado = '1' where id = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();
    return getResultObject(true, 'Documento cerrado con exito', array(
        'idparent' => intval($idparent),
        'cerrado' => '1',
    ));
}

/**
 * Guarda el monto recibido para un cierre de caja en MySql.
 *  * @param array $params
 * @return array{data: array, message: string, status: bool}
 */
function mySqlCierreCajaSave($params)
{
    $fecha = $params['fecha'];
    $codusua = $params['codusua'];
    $codtarj = $params['codtarj'];
    $recibido = $params['recibido'];

    if ($fecha == '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua == '') {
        return getResultObject(false, 'Debe indicar el usuario del cierre de caja');
    }

    if ($codtarj == '') {
        return getResultObject(false, 'No hay codigo de moneda o medio de pago');
    }

    // Conecta con el servidor e inicia una transaccion.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Inicia una transaccion.
    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Inserta o actualiza el registro.
    $sqlCommand =
        "insert into cierrecaja (
				fecha, codusua, codtarj, recibido)
			values (
				'$fecha', '$codusua', '$codtarj', '$recibido')
			on duplicate key update
				recibido = '$recibido';";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Finaliza la transaccion.
    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();

    return getResultObject(true, 'Registro guardado con exito');
}

/**
 * Devuelve el siguiente correlativo para la tabla indicada.
 * @param MySqlDataManager $mySql
 * @param string $tableName
 * @param string &$errorMessage
 * @return int|false
 */
function getNextCorrelativeId($mySql, $tableName, &$errorMessage)
{
    $allowedTables = array('cierrecaja', 'cierrecajadet1', 'cierrecajadet2', 'cierrecajadet3', 'cierrecaja3', 'entradas');
    if (!in_array($tableName, $allowedTables, true)) {
        $errorMessage = 'Tabla no permitida para correlativo';
        return false;
    }

    $sqlCommand = "select t.id from $tableName as t order by t.id desc limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $errorMessage = $mySql->GetErrorMessage();
        return false;
    }

    if (count($result) === 0) {
        return 1;
    }

    return intval($result[0]['id']) + 1;
}

/**
 * Obtiene el cliente por id desde smartsoft_cxc.
 * @param string $clienteId
 * @param string &$errorMessage
 * @param bool $strictWhenMissing
 * @return array|false
 */
function resolveClienteCxcById($clienteId, &$errorMessage, $strictWhenMissing = true)
{
    $clienteId = trim((string) $clienteId);
    if ($clienteId === '') {
        if ($strictWhenMissing) {
            $errorMessage = 'Debe indicar el cliente';
            return false;
        }

        return array('id' => '', 'nombre' => '');
    }

    if (!preg_match('/^[0-9]+$/', $clienteId)) {
        $errorMessage = 'Debe indicar un cliente valido';
        return false;
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_CXC);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        $errorMessage = $conn->GetErrorMessage();
        return false;
    }

    $clienteIdSql = escapeSqlLiteral($clienteId);
    $sqlCommand = "select t.id, t.nombre from clientes as t where t.id = '$clienteIdSql' limit 1";
    $result = $conn->Query($sqlCommand);

    if ($result === false) {
        $errorMessage = $conn->GetErrorMessage();
        $conn->Close();
        return false;
    }

    if (count($result) === 0) {
        $conn->Close();

        if ($strictWhenMissing) {
            $errorMessage = 'El cliente seleccionado no existe';
            return false;
        }

        return array('id' => $clienteId, 'nombre' => '');
    }

    $cliente = array(
        'id' => trim((string) ($result[0]['id'] ?? '')),
        'nombre' => trim((string) ($result[0]['nombre'] ?? '')),
    );

    $conn->Close();
    return $cliente;
}

/**
 * Garantiza que exista cabecera en cierrecaja y retorna su id.
 * Si no existe, la crea con correlativo.
 * @param MySqlDataManager $mySql
 * @param string $id
 * @param string $fecha
 * @param string $codusua
 * @param string &$errorMessage
 * @param bool $createWhenMissing
 * @return int|false
 */
function ensureCierreCabeceraId($mySql, $id, $fecha, $codusua, &$errorMessage, $createWhenMissing = true)
{
    $id = trim((string) $id);
    $fechaSql = escapeSqlLiteral($fecha);
    $codusuaSql = escapeSqlLiteral($codusua);

    if ($id !== '') {
        $idSql = escapeSqlLiteral($id);
        $sqlCommand = "select t.id from cierrecaja as t where t.id = '$idSql' limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $errorMessage = $mySql->GetErrorMessage();
            return false;
        }

        if (count($result) > 0) {
            return intval($result[0]['id']);
        }
    }

    $sqlCommand = "select t.id from cierrecaja as t where t.fecha = '$fechaSql' and t.codusua = '$codusuaSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $errorMessage = $mySql->GetErrorMessage();
        return false;
    }

    if (count($result) > 0) {
        return intval($result[0]['id']);
    }

    if ($createWhenMissing !== true) {
        $errorMessage = 'No se encontro la cabecera del cierre de caja';
        return false;
    }

    $nextId = getNextCorrelativeId($mySql, 'cierrecaja', $errorMessage);
    if ($nextId === false) {
        return false;
    }

    $sqlCommand = "insert into cierrecaja (id, fecha, codusua, cerrado) values ('$nextId', '$fechaSql', '$codusuaSql', '0')";
    if ($mySql->Query($sqlCommand) === false) {
        $errorMessage = $mySql->GetErrorMessage();
        return false;
    }

    return intval($nextId);
}

/**
 * Sincroniza el detalle del grid 1 en cierrecajadet1 para un idparent.
 * Estrategia: reemplazo completo por el arreglo recibido.
 * @param MySqlDataManager $mySql
 * @param int $idparent
 * @param array $grid1
 * @param string &$errorMessage
 * @return bool
 */
function syncCierreCajaDetalle1($mySql, $idparent, $grid1, &$errorMessage)
{
    $idparentSql = escapeSqlLiteral($idparent);

    $sqlCommand = "delete from cierrecajadet1 where idparent = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $errorMessage = $mySql->GetErrorMessage();
        return false;
    }

    if (!is_array($grid1) || count($grid1) === 0) {
        return true;
    }

    $nextId = getNextCorrelativeId($mySql, 'cierrecajadet1', $errorMessage);
    if ($nextId === false) {
        return false;
    }

    foreach ($grid1 as $row) {
        if (!is_array($row)) {
            continue;
        }

        $codtarj = trim((string) ($row['codtarj'] ?? ''));
        if ($codtarj === '') {
            continue;
        }

        $total = round(floatval($row['total'] ?? 0), 2);
        $recibido = round(floatval($row['recibido'] ?? 0), 2);
        $diferencia = round(floatval($row['diferencia'] ?? 0), 2);

        $codtarjSql = escapeSqlLiteral($codtarj);
        $totalSql = number_format($total, 2, '.', '');
        $recibidoSql = number_format($recibido, 2, '.', '');
        $diferenciaSql = number_format($diferencia, 2, '.', '');

        $sqlCommand = "insert into cierrecajadet1 (id, idparent, codtarj, total, recibido, diferencia) values ('$nextId', '$idparentSql', '$codtarjSql', '$totalSql', '$recibidoSql', '$diferenciaSql')";
        if ($mySql->Query($sqlCommand) === false) {
            $errorMessage = $mySql->GetErrorMessage();
            return false;
        }

        $nextId++;
    }

    return true;
}

/**
 * Inserta un registro en cierrecajadet2.
 * Si no existe cabecera, la crea y retorna su id para relacionar detalle1/detalle2.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle2Save($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $grid1 = isset($params['grid1']) && is_array($params['grid1']) ? $params['grid1'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));
    $cerrado = trim((string) ($cabecera['cerrado'] ?? '0'));

    $idmed = trim((string) ($detalle2['idmed'] ?? ''));
    $idDetalle2 = trim((string) ($detalle2['id'] ?? ''));
    $codtarj = trim((string) ($detalle2['codtarj'] ?? ''));
    $fechaDetalle = trim((string) ($detalle2['fecha'] ?? ''));
    $referencia = trim((string) ($detalle2['referencia'] ?? ''));
    $idban = trim((string) ($detalle2['idban'] ?? ''));
    $monto = round(floatval($detalle2['monto'] ?? 0), 2);
    $dt = trim((string) ($detalle2['dt'] ?? '0'));

    if ($fecha === '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    if ($idmed === '') {
        return getResultObject(false, 'Debe indicar el instrumento');
    }

    if ($fechaDetalle === '') {
        return getResultObject(false, 'Debe indicar la fecha del detalle');
    }

    if ($codtarj === '') {
        return getResultObject(false, 'No se pudo determinar el codtarj del instrumento');
    }

    if ($monto < 0) {
        return getResultObject(false, 'Debe indicar un monto valido (igual o mayor a cero)');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';
    $idparent = ensureCierreCabeceraId($mySql, $idCabecera, $fecha, $codusua, $errorMessage);
    if ($idparent === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idparentSql = escapeSqlLiteral($idparent);

    // Si el detalle ya existe y tiene productos asociados, el monto debe ser exactamente
    // la suma de cierrecajadet3 y no puede modificarse manualmente.
    if ($idDetalle2 !== '') {
        $idDetalle2Sql = escapeSqlLiteral($idDetalle2);
        $sqlCommand = "select count(*) as totalitems, round(coalesce(sum(t.monto), 0), 2) as totalmonto from cierrecajadet3 as t where t.idparent = '$idparentSql' and t.idrow = '$idDetalle2Sql'";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $hasProductos = count($result) > 0 && intval($result[0]['totalitems']) > 0;
        $totalProductos = $hasProductos ? round(floatval($result[0]['totalmonto']), 2) : 0;

        if ($hasProductos) {
            if (abs($monto - $totalProductos) > 0.009) {
                $mySql->Query('rollback;');
                $mySql->Close();
                return getResultObject(false, 'El monto no coincide con la suma de productos. Para indicar un monto manual, elimine primero todos los productos asociados.');
            }

            $monto = $totalProductos;
            $dt = '1';
        } else {
            $dt = '0';
        }
    }

    $idmedSql = escapeSqlLiteral($idmed);
    $codtarjSql = escapeSqlLiteral($codtarj);
    $fechaDetalleSql = escapeSqlLiteral($fechaDetalle);
    $referenciaSql = escapeSqlLiteral($referencia);
    $idbanSql = escapeSqlLiteral($idban === '' ? '0' : $idban);
    $montoSql = number_format($monto, 2, '.', '');
    $dtSql = escapeSqlLiteral($dt === '' ? '0' : $dt);

    // Si el detalle viene con id, se actualiza; si no, se inserta con correlativo.
    if ($idDetalle2 !== '') {
        $idDetalle2Sql = escapeSqlLiteral($idDetalle2);
        $sqlCommand = "select t.id from cierrecajadet2 as t where t.id = '$idDetalle2Sql' and t.idparent = '$idparentSql' limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        if (count($result) === 0) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, 'No se encontro el detalle que desea modificar');
        }

        $sqlCommand = "update cierrecajadet2 set idmed = '$idmedSql', codtarj = '$codtarjSql', fecha = '$fechaDetalleSql', referencia = '$referenciaSql', idban = '$idbanSql', monto = '$montoSql', dt = '$dtSql' where id = '$idDetalle2Sql' and idparent = '$idparentSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedDetalle2Id = intval($idDetalle2);
        $successMessage = 'Registro de detalle actualizado con exito';
    } else {
        $nextDetalle2Id = getNextCorrelativeId($mySql, 'cierrecajadet2', $errorMessage);
        if ($nextDetalle2Id === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $errorMessage);
        }

        $sqlCommand = "insert into cierrecajadet2 (id, idparent, idmed, codtarj, fecha, referencia, idban, monto, dt) values ('$nextDetalle2Id', '$idparentSql', '$idmedSql', '$codtarjSql', '$fechaDetalleSql', '$referenciaSql', '$idbanSql', '$montoSql', '$dtSql')";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedDetalle2Id = intval($nextDetalle2Id);
        $successMessage = 'Registro de detalle guardado con exito';
    }

    if (!syncCierreCajaDetalle1($mySql, $idparent, $grid1, $errorMessage)) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    if ($cerrado !== '1') {
        $cerradoSql = escapeSqlLiteral($cerrado === '' ? '0' : $cerrado);
        $sqlCommand = "update cierrecaja set cerrado = '$cerradoSql' where id = '$idparentSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();

    return getResultObject(true, $successMessage, array(
        'id' => intval($savedDetalle2Id),
        'idparent' => intval($idparent),
    ));
}

/**
 * Elimina un registro de cierrecajadet2 y sincroniza cierrecajadet1.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle2Delete($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $grid1 = isset($params['grid1']) && is_array($params['grid1']) ? $params['grid1'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));
    $idDetalle2 = trim((string) ($detalle2['id'] ?? ''));

    if ($idDetalle2 === '') {
        return getResultObject(false, 'No se pudo determinar el registro de detalle a eliminar');
    }

    if ($fecha === '' && $idCabecera === '') {
        return getResultObject(false, 'Debe indicar la cabecera del cierre de caja');
    }

    if ($codusua === '' && $idCabecera === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';

    $idparent = ensureCierreCabeceraId($mySql, $idCabecera, $fecha, $codusua, $errorMessage, false);
    if ($idparent === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idDetalle2Sql = escapeSqlLiteral($idDetalle2);
    $idparentSql = escapeSqlLiteral($idparent);

    // Elimina los productos asociados (det3) antes de borrar el detalle principal.
    $sqlCommand = "delete from cierrecajadet3 where idparent = '$idparentSql' and idrow = '$idDetalle2Sql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Elimina el cliente asociado a la fila de detalle principal.
    $sqlCommand = "delete from cierrecaja3 where idparent = '$idDetalle2Sql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $sqlCommand = "delete from cierrecajadet2 where id = '$idDetalle2Sql' and idparent = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (!syncCierreCajaDetalle1($mySql, $idparent, $grid1, $errorMessage)) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();
    return getResultObject(true, 'Registro de detalle eliminado con exito', array('idparent' => intval($idparent)));
}

/**
 * Carga el detalle de productos (cierrecajadet3) para un registro de cierrecajadet2.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle3Load($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();

    $idparent = trim((string) ($cabecera['id'] ?? ''));
    $idrow = trim((string) ($detalle2['id'] ?? ''));

    if ($idparent === '') {
        return getResultObject(false, 'Debe indicar la cabecera del cierre de caja');
    }

    if ($idrow === '') {
        return getResultObject(false, 'Debe indicar el registro del detalle principal');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $idparentSql = escapeSqlLiteral($idparent);
    $idrowSql = escapeSqlLiteral($idrow);

    $sqlCommand = "select t.* from cierrecajadet3 as t where t.idparent = '$idparentSql' and t.idrow = '$idrowSql' order by t.id";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $mySql->Close();
    return getResultObject(true, '', $result);
}

/**
 * Carga el cliente asociado a un registro de cierrecajadet2.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle3ClienteLoad($params)
{
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $idrow = trim((string) ($detalle2['id'] ?? ''));

    if ($idrow === '') {
        return getResultObject(false, 'Debe indicar el registro del detalle principal');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $idrowSql = escapeSqlLiteral($idrow);
    $sqlCommand = "select t.id, t.idparent, t.idcli from cierrecaja3 as t where t.idparent = '$idrowSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $data = array(
        'id' => '',
        'idparent' => intval($idrow),
        'idcli' => '',
        'nombre' => '',
    );

    if (count($result) > 0) {
        $data['id'] = intval($result[0]['id'] ?? 0);
        $data['idparent'] = intval($result[0]['idparent'] ?? $idrow);
        $data['idcli'] = trim((string) ($result[0]['idcli'] ?? ''));

        if ($data['idcli'] !== '') {
            $clienteError = '';
            $cliente = resolveClienteCxcById($data['idcli'], $clienteError, false);
            if ($cliente !== false) {
                $data['nombre'] = $cliente['nombre'] ?? '';
            }
        }
    }

    $mySql->Close();
    return getResultObject(true, '', $data);
}

/**
 * Guarda el cliente asociado a un registro de cierrecajadet2.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle3ClienteSave($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $cliente = isset($params['cliente']) && is_array($params['cliente']) ? $params['cliente'] : array();

    $idparent = trim((string) ($cabecera['id'] ?? ''));
    $idrow = trim((string) ($detalle2['id'] ?? ''));
    $idcli = trim((string) ($cliente['idcli'] ?? ''));

    if ($idparent === '') {
        return getResultObject(false, 'Debe indicar la cabecera del cierre de caja');
    }

    if ($idrow === '') {
        return getResultObject(false, 'Debe indicar el registro del detalle principal');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';

    $idparentSql = escapeSqlLiteral($idparent);
    $idrowSql = escapeSqlLiteral($idrow);

    // Verifica que la fila de detalle2 exista antes de asociar cliente.
    $sqlCommand = "select t.id from cierrecajadet2 as t where t.id = '$idrowSql' and t.idparent = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro el registro principal del detalle');
    }

    // Permite limpiar cliente solo cuando no existan productos asociados.
    if ($idcli === '') {
        $sqlCommand = "select count(*) as totalitems from cierrecajadet3 as t where t.idparent = '$idparentSql' and t.idrow = '$idrowSql'";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $hasProducts = count($result) > 0 && intval($result[0]['totalitems']) > 0;
        if ($hasProducts) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, 'No puede dejar el cliente en blanco mientras existan productos asociados. Puede cambiarlo por otro cliente.');
        }

        $sqlCommand = "delete from cierrecaja3 where idparent = '$idrowSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        if ($mySql->CommitTransaction() === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $mySql->Close();
        return getResultObject(true, 'Cliente removido con exito', array(
            'idparent' => intval($idrow),
            'idcli' => '',
            'nombre' => '',
        ));
    }

    $clienteInfo = resolveClienteCxcById($idcli, $errorMessage, true);
    if ($clienteInfo === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idcliSql = escapeSqlLiteral($idcli);

    $sqlCommand = "select t.id from cierrecaja3 as t where t.idparent = '$idrowSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) > 0) {
        $idCierreCaja3 = intval($result[0]['id']);
        $idCierreCaja3Sql = escapeSqlLiteral($idCierreCaja3);
        $sqlCommand = "update cierrecaja3 set idcli = '$idcliSql' where id = '$idCierreCaja3Sql' and idparent = '$idrowSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }
    } else {
        $nextId = getNextCorrelativeId($mySql, 'cierrecaja3', $errorMessage);
        if ($nextId === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $errorMessage);
        }

        $sqlCommand = "insert into cierrecaja3 (id, idparent, idcli) values ('$nextId', '$idrowSql', '$idcliSql')";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $idCierreCaja3 = intval($nextId);
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();

    return getResultObject(true, 'Cliente asociado con exito', array(
        'id' => intval($idCierreCaja3),
        'idparent' => intval($idrow),
        'idcli' => trim((string) ($clienteInfo['id'] ?? $idcli)),
        'nombre' => trim((string) ($clienteInfo['nombre'] ?? '')),
    ));
}

/**
 * Inserta o actualiza un registro en cierrecajadet3.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle3Save($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $detalle3 = isset($params['detalle3']) && is_array($params['detalle3']) ? $params['detalle3'] : array();

    $idparent = trim((string) ($cabecera['id'] ?? ''));
    $idrow = trim((string) ($detalle2['id'] ?? ''));

    $idDetalle3 = trim((string) ($detalle3['id'] ?? ''));
    $codigo = trim((string) ($detalle3['codigo'] ?? ''));
    $tipoprecio = trim((string) ($detalle3['tipoprecio'] ?? ''));
    $descrip = trim((string) ($detalle3['descrip'] ?? ''));
    $precio = round(floatval($detalle3['precio'] ?? 0), 2);
    $cantidad = intval($detalle3['cantidad'] ?? 0);
    $isManualMode = ($codigo === '');

    if ($isManualMode) {
        $tipoprecio = '-';
        $cantidad = 1;
        $monto = round(floatval($detalle3['monto'] ?? 0), 2);
        $precio = $monto;
    } else {
        $monto = round($precio * $cantidad, 2);
    }

    if ($idparent === '') {
        return getResultObject(false, 'Debe indicar la cabecera del cierre de caja');
    }

    if ($idrow === '') {
        return getResultObject(false, 'Debe indicar el registro del detalle principal');
    }

    if (!$isManualMode && $tipoprecio !== '1' && $tipoprecio !== '2' && $tipoprecio !== '3') {
        return getResultObject(false, 'Debe indicar un tipo de precio valido (1, 2 o 3)');
    }

    if ($descrip === '') {
        return getResultObject(false, 'Debe indicar la descripcion del producto');
    }

    if ($precio <= 0) {
        return getResultObject(false, 'Debe indicar un precio mayor a cero');
    }

    if ($cantidad <= 0) {
        return getResultObject(false, 'Debe indicar una cantidad mayor a cero');
    }

    if ($monto <= 0) {
        return getResultObject(false, 'Debe indicar un monto mayor a cero');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';

    $idparentSql = escapeSqlLiteral($idparent);
    $idrowSql = escapeSqlLiteral($idrow);
    $codigoSql = escapeSqlLiteral($codigo);
    $tipoprecioSql = escapeSqlLiteral($tipoprecio);
    $descripSql = escapeSqlLiteral($descrip);
    $precioSql = number_format($precio, 2, '.', '');
    $cantidadSql = intval($cantidad);
    $montoSql = number_format($monto, 2, '.', '');

    // Verifica que el detalle principal exista para evitar huerfanos en det3.
    $sqlCommand = "select t.id from cierrecajadet2 as t where t.id = '$idrowSql' and t.idparent = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro el registro principal del detalle');
    }

    // Requiere cliente asociado antes de permitir productos en det3.
    $sqlCommand = "select t.idcli from cierrecaja3 as t where t.idparent = '$idrowSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0 || trim((string) ($result[0]['idcli'] ?? '')) === '') {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'Debe indicar un cliente antes de agregar productos');
    }

    if ($idDetalle3 !== '') {
        $idDetalle3Sql = escapeSqlLiteral($idDetalle3);
        $sqlCommand = "select t.id from cierrecajadet3 as t where t.id = '$idDetalle3Sql' and t.idparent = '$idparentSql' and t.idrow = '$idrowSql' limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        if (count($result) === 0) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, 'No se encontro el detalle de producto que desea modificar');
        }

        $sqlCommand = "update cierrecajadet3 set codigo = '$codigoSql', tipoprecio = '$tipoprecioSql', descrip = '$descripSql', precio = '$precioSql', cantidad = '$cantidadSql', monto = '$montoSql' where id = '$idDetalle3Sql' and idparent = '$idparentSql' and idrow = '$idrowSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedId = intval($idDetalle3);
        $successMessage = 'Registro de producto actualizado con exito';
    } else {
        $nextDetalle3Id = getNextCorrelativeId($mySql, 'cierrecajadet3', $errorMessage);
        if ($nextDetalle3Id === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $errorMessage);
        }

        $sqlCommand = "insert into cierrecajadet3 (id, idparent, idrow, codigo, tipoprecio, descrip, precio, cantidad, monto) values ('$nextDetalle3Id', '$idparentSql', '$idrowSql', '$codigoSql', '$tipoprecioSql', '$descripSql', '$precioSql', '$cantidadSql', '$montoSql')";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedId = intval($nextDetalle3Id);
        $successMessage = 'Registro de producto guardado con exito';
    }

    // Sincroniza la fila principal con el agregado de productos en det3.
    $sqlCommand = "select count(*) as totalitems, round(coalesce(sum(monto), 0), 2) as totalmonto from cierrecajadet3 where idparent = '$idparentSql' and idrow = '$idrowSql'";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $hasDetail = count($result) > 0 && intval($result[0]['totalitems']) > 0;
    $totalMontoDetalle3 = $hasDetail ? round(floatval($result[0]['totalmonto']), 2) : 0;
    $nextDt = $hasDetail ? '1' : '0';
    $totalMontoSql = number_format($totalMontoDetalle3, 2, '.', '');

    $sqlCommand = "update cierrecajadet2 set dt = '$nextDt', monto = '$totalMontoSql' where id = '$idrowSql' and idparent = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();
    return getResultObject(true, $successMessage, array(
        'id' => intval($savedId),
        'idparent' => intval($idparent),
        'idrow' => intval($idrow),
        'hasDetail' => $hasDetail,
        'montoTotal' => $totalMontoDetalle3,
    ));
}

/**
 * Elimina un registro de cierrecajadet3.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaDetalle3Delete($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $detalle2 = isset($params['detalle2']) && is_array($params['detalle2']) ? $params['detalle2'] : array();
    $detalle3 = isset($params['detalle3']) && is_array($params['detalle3']) ? $params['detalle3'] : array();

    $idparent = trim((string) ($cabecera['id'] ?? ''));
    $idrow = trim((string) ($detalle2['id'] ?? ''));
    $idDetalle3 = trim((string) ($detalle3['id'] ?? ''));

    if ($idparent === '') {
        return getResultObject(false, 'Debe indicar la cabecera del cierre de caja');
    }

    if ($idrow === '') {
        return getResultObject(false, 'Debe indicar el registro del detalle principal');
    }

    if ($idDetalle3 === '') {
        return getResultObject(false, 'Debe indicar el registro de producto a eliminar');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $idparentSql = escapeSqlLiteral($idparent);
    $idrowSql = escapeSqlLiteral($idrow);
    $idDetalle3Sql = escapeSqlLiteral($idDetalle3);

    $sqlCommand = "delete from cierrecajadet3 where id = '$idDetalle3Sql' and idparent = '$idparentSql' and idrow = '$idrowSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Ajusta dt y monto de det2 segun existan o no productos asociados en det3.
    $sqlCommand = "select count(*) as totalitems, round(coalesce(sum(monto), 0), 2) as totalmonto from cierrecajadet3 where idparent = '$idparentSql' and idrow = '$idrowSql'";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $hasDetail = count($result) > 0 && intval($result[0]['totalitems']) > 0;
    $totalMontoDetalle3 = $hasDetail ? round(floatval($result[0]['totalmonto']), 2) : 0;
    $nextDt = $hasDetail ? '1' : '0';
    $totalMontoSql = number_format($totalMontoDetalle3, 2, '.', '');
    $sqlCommand = "update cierrecajadet2 set dt = '$nextDt', monto = '$totalMontoSql' where id = '$idrowSql' and idparent = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();
    return getResultObject(true, 'Registro de producto eliminado con exito', array(
        'idparent' => intval($idparent),
        'idrow' => intval($idrow),
        'id' => intval($idDetalle3),
        'hasDetail' => $hasDetail,
        'montoTotal' => $totalMontoDetalle3,
    ));
}

/**
 * Carga las entradas asociadas a la cabecera del cierre de caja.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaEntradasLoad($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));

    if ($idCabecera === '' && $fecha === '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($idCabecera === '' && $codusua === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($idCabecera !== '') {
        $idCabeceraSql = escapeSqlLiteral($idCabecera);
        $sqlCommand = "select t.id from cierrecaja as t where t.id = '$idCabeceraSql' limit 1";
    } else {
        $fechaSql = escapeSqlLiteral($fecha);
        $codusuaSql = escapeSqlLiteral($codusua);
        $sqlCommand = "select t.id from cierrecaja as t where t.fecha = '$fechaSql' and t.codusua = '$codusuaSql' limit 1";
    }

    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    if (count($result) === 0) {
        $mySql->Close();
        return getResultObject(true, '', array());
    }

    $idparent = trim((string) ($result[0]['id'] ?? ''));
    $idparentSql = escapeSqlLiteral($idparent);

    $sqlCommand = "select t.id, t.idparent, t.idcli, coalesce(t.nomcli, '') as nomcli, t.codtarj, t.descrip, round(coalesce(t.monto, 0), 2) as monto from entradas as t where t.idparent = '$idparentSql' order by t.id";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $mySql->Close();
    return getResultObject(true, '', $result);
}

/**
 * Inserta o actualiza una entrada asociada a la cabecera del cierre de caja.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaEntradasSave($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $entrada = isset($params['entrada']) && is_array($params['entrada']) ? $params['entrada'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));
    $cerrado = trim((string) ($cabecera['cerrado'] ?? '0'));

    $idEntrada = trim((string) ($entrada['id'] ?? ''));
    $idcli = trim((string) ($entrada['idcli'] ?? ''));
    $nomcli = trim((string) ($entrada['nomcli'] ?? ''));
    $codtarj = strtoupper(trim((string) ($entrada['codtarj'] ?? '')));
    $descrip = trim((string) ($entrada['descrip'] ?? ''));
    $monto = round(floatval($entrada['monto'] ?? 0), 2);

    if ($fecha === '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($codusua === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    if ($cerrado === '1') {
        return getResultObject(false, 'El documento ya se encuentra cerrado');
    }

    if ($idcli === '') {
        return getResultObject(false, 'Debe indicar el cliente');
    }

    if ($codtarj === '') {
        return getResultObject(false, 'Debe indicar el medio de pago');
    }

    if ($descrip === '') {
        return getResultObject(false, 'Debe indicar la descripcion');
    }

    if ($monto <= 0) {
        return getResultObject(false, 'Debe indicar un monto mayor a cero');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';
    $idparent = ensureCierreCabeceraId($mySql, $idCabecera, $fecha, $codusua, $errorMessage);
    if ($idparent === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idparentSql = escapeSqlLiteral($idparent);

    $sqlCommand = "select t.cerrado from cierrecaja as t where t.id = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro la cabecera del cierre de caja');
    }

    if (strval($result[0]['cerrado'] ?? '0') === '1') {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'El documento se encuentra cerrado');
    }

    $clienteInfo = resolveClienteCxcById($idcli, $errorMessage, true);
    if ($clienteInfo === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    if ($nomcli === '') {
        $nomcli = trim((string) ($clienteInfo['nombre'] ?? ''));
    }

    if ($nomcli === '') {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'Debe indicar el nombre del cliente');
    }

    $idcliSql = escapeSqlLiteral($clienteInfo['id'] ?? $idcli);
    $nomcliSql = escapeSqlLiteral($nomcli);
    $codtarjSql = escapeSqlLiteral($codtarj);
    $descripSql = escapeSqlLiteral($descrip);
    $montoSql = number_format($monto, 2, '.', '');

    if ($idEntrada !== '') {
        $idEntradaSql = escapeSqlLiteral($idEntrada);
        $sqlCommand = "select t.id from entradas as t where t.id = '$idEntradaSql' and t.idparent = '$idparentSql' limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        if (count($result) === 0) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, 'No se encontro la entrada que desea modificar');
        }

        $sqlCommand = "update entradas set idcli = '$idcliSql', nomcli = '$nomcliSql', codtarj = '$codtarjSql', descrip = '$descripSql', monto = '$montoSql' where id = '$idEntradaSql' and idparent = '$idparentSql'";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedId = intval($idEntrada);
        $successMessage = 'Entrada actualizada con exito';
    } else {
        $nextId = getNextCorrelativeId($mySql, 'entradas', $errorMessage);
        if ($nextId === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $errorMessage);
        }

        $sqlCommand = "insert into entradas (id, idparent, idcli, nomcli, codtarj, descrip, monto) values ('$nextId', '$idparentSql', '$idcliSql', '$nomcliSql', '$codtarjSql', '$descripSql', '$montoSql')";
        if ($mySql->Query($sqlCommand) === false) {
            $mySql->Query('rollback;');
            $mySql->Close();
            return getResultObject(false, $mySql->GetErrorMessage());
        }

        $savedId = intval($nextId);
        $successMessage = 'Entrada guardada con exito';
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();

    return getResultObject(true, $successMessage, array(
        'id' => intval($savedId),
        'idparent' => intval($idparent),
        'idcli' => trim((string) ($clienteInfo['id'] ?? $idcli)),
        'nomcli' => $nomcli,
        'codtarj' => $codtarj,
        'descrip' => $descrip,
        'monto' => $monto,
    ));
}

/**
 * Elimina una entrada asociada a la cabecera del cierre de caja.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaEntradasDelete($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();
    $entrada = isset($params['entrada']) && is_array($params['entrada']) ? $params['entrada'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));
    $idEntrada = trim((string) ($entrada['id'] ?? ''));

    if ($idEntrada === '') {
        return getResultObject(false, 'Debe indicar la entrada a eliminar');
    }

    if ($idCabecera === '' && $fecha === '') {
        return getResultObject(false, 'Debe indicar la fecha del cierre de caja');
    }

    if ($idCabecera === '' && $codusua === '') {
        return getResultObject(false, 'Debe indicar la caja del cierre de caja');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $errorMessage = '';
    $idparent = ensureCierreCabeceraId($mySql, $idCabecera, $fecha, $codusua, $errorMessage, false);
    if ($idparent === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $errorMessage);
    }

    $idparentSql = escapeSqlLiteral($idparent);
    $idEntradaSql = escapeSqlLiteral($idEntrada);

    $sqlCommand = "select t.cerrado from cierrecaja as t where t.id = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro la cabecera del cierre de caja');
    }

    if (strval($result[0]['cerrado'] ?? '0') === '1') {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'El documento se encuentra cerrado');
    }

    $sqlCommand = "select t.id from entradas as t where t.id = '$idEntradaSql' and t.idparent = '$idparentSql' limit 1";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if (count($result) === 0) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, 'No se encontro la entrada que desea eliminar');
    }

    $sqlCommand = "delete from entradas where id = '$idEntradaSql' and idparent = '$idparentSql'";
    if ($mySql->Query($sqlCommand) === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->CommitTransaction() === false) {
        $mySql->Query('rollback;');
        $mySql->Close();
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $mySql->Close();
    return getResultObject(true, 'Entrada eliminada con exito', array(
        'id' => intval($idEntrada),
        'idparent' => intval($idparent),
    ));
}

/**
 * Carga los datos del reporte CxC y Entradas para una cabecera de cierre.
 * @param array $params
 * @return array
 */
function mySqlCierreCajaReporteCxcEntradas($params)
{
    $cabecera = isset($params['cabecera']) && is_array($params['cabecera']) ? $params['cabecera'] : array();

    $idCabecera = trim((string) ($cabecera['id'] ?? ''));
    $fecha = trim((string) ($cabecera['fecha'] ?? ''));
    $codusua = trim((string) ($cabecera['codusua'] ?? ''));

    if ($idCabecera === '' && ($fecha === '' || $codusua === '')) {
        return getResultObject(false, 'Debe indicar el documento del cierre de caja');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($idCabecera !== '') {
        $idCabeceraSql = escapeSqlLiteral($idCabecera);
        $sqlCommand = "select t.id, t.fecha, t.codusua, t.cerrado from cierrecaja as t where t.id = '$idCabeceraSql' limit 1";
    } else {
        $fechaSql = escapeSqlLiteral($fecha);
        $codusuaSql = escapeSqlLiteral($codusua);
        $sqlCommand = "select t.id, t.fecha, t.codusua, t.cerrado from cierrecaja as t where t.fecha = '$fechaSql' and t.codusua = '$codusuaSql' limit 1";
    }

    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    if (count($result) === 0) {
        $mySql->Close();
        return getResultObject(false, 'No se encontro el documento del cierre de caja');
    }

    $cabeceraRow = $result[0];
    $idparent = trim((string) ($cabeceraRow['id'] ?? ''));
    $fechaCabecera = trim((string) ($cabeceraRow['fecha'] ?? $fecha));
    $codusuaCabecera = trim((string) ($cabeceraRow['codusua'] ?? $codusua));
    $cerradoCabecera = trim((string) ($cabeceraRow['cerrado'] ?? ''));

    $idparentSql = escapeSqlLiteral($idparent);

    $sqlCommand =
        "select
            d3.id,
            d3.idrow,
            round(coalesce(d3.cantidad, 0), 0) as cantidad,
            coalesce(d3.codigo, '') as codigo,
            coalesce(d3.descrip, '') as descrip,
            upper(trim(coalesce(d2.codtarj, ''))) as codtarj,
            coalesce(i.descripcion, '') as instrumento,
            round(coalesce(d3.monto, 0), 2) as monto,
            coalesce(c3.idcli, '') as idcli
        from
            cierrecajadet3 as d3
            left join cierrecajadet2 as d2
            on d2.id = d3.idrow and d2.idparent = d3.idparent
            left join instrumentos as i
            on i.id = d2.idmed
            left join cierrecaja3 as c3
            on c3.idparent = d2.id
        where
            d3.idparent = '$idparentSql'
        order by
            d3.id,
            d3.idrow";
    $salidasRaw = $mySql->Query($sqlCommand);
    if ($salidasRaw === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $sqlCommand =
        "select
            e.id,
            coalesce(e.idcli, '') as idcli,
            coalesce(e.nomcli, '') as nomcli,
            upper(trim(coalesce(e.codtarj, ''))) as codtarj,
            coalesce(e.descrip, '') as descrip,
            round(coalesce(e.monto, 0), 2) as monto,
            coalesce(
                (select i.descripcion from instrumentos as i where upper(trim(coalesce(i.codtarj, ''))) = upper(trim(coalesce(e.codtarj, ''))) order by i.id limit 1),
                ''
            ) as instrumento
        from
            entradas as e
        where
            e.idparent = '$idparentSql'
        order by
            e.id";
    $entradasRaw = $mySql->Query($sqlCommand);
    if ($entradasRaw === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $clientesIds = array();

    for ($i = 0; $i < count($salidasRaw); $i++) {
        $idcli = trim((string) ($salidasRaw[$i]['idcli'] ?? ''));
        if ($idcli !== '' && preg_match('/^[0-9]+$/', $idcli) && !in_array($idcli, $clientesIds, true)) {
            $clientesIds[] = $idcli;
        }
    }

    for ($i = 0; $i < count($entradasRaw); $i++) {
        $idcli = trim((string) ($entradasRaw[$i]['idcli'] ?? ''));
        if ($idcli !== '' && preg_match('/^[0-9]+$/', $idcli) && !in_array($idcli, $clientesIds, true)) {
            $clientesIds[] = $idcli;
        }
    }

    $clientesById = array();

    if (count($clientesIds) > 0) {
        $cxcDbInfo = getMySqlDbInfo(SMARTSOFT_CXC);
        $cxcConn = new MySqlDataManager($cxcDbInfo);

        if (!$cxcConn->IsConnected()) {
            $msg = $cxcConn->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        $idsSql = array();
        for ($i = 0; $i < count($clientesIds); $i++) {
            $idsSql[] = "'" . escapeSqlLiteral($clientesIds[$i]) . "'";
        }

        $sqlCommand = "select t.id, coalesce(t.nombre, '') as nombre from clientes as t where t.id in (" . implode(',', $idsSql) . ")";
        $clientesResult = $cxcConn->Query($sqlCommand);
        if ($clientesResult === false) {
            $msg = $cxcConn->GetErrorMessage();
            $cxcConn->Close();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        for ($i = 0; $i < count($clientesResult); $i++) {
            $key = trim((string) ($clientesResult[$i]['id'] ?? ''));
            if ($key === '') {
                continue;
            }

            $clientesById[$key] = trim((string) ($clientesResult[$i]['nombre'] ?? ''));
        }

        $cxcConn->Close();
    }

    $salidas = array();
    for ($i = 0; $i < count($salidasRaw); $i++) {
        $idcli = trim((string) ($salidasRaw[$i]['idcli'] ?? ''));
        $clienteNombre = trim((string) ($clientesById[$idcli] ?? ''));
        if ($clienteNombre === '') {
            $clienteNombre = $idcli;
        }

        $salidas[] = array(
            'fecha' => $fechaCabecera,
            'cliente' => $clienteNombre,
            'cantidad' => intval($salidasRaw[$i]['cantidad'] ?? 0),
            'codigo' => trim((string) ($salidasRaw[$i]['codigo'] ?? '')),
            'descrip' => trim((string) ($salidasRaw[$i]['descrip'] ?? '')),
            'codtarj' => strtoupper(trim((string) ($salidasRaw[$i]['codtarj'] ?? ''))),
            'instrumento' => trim((string) ($salidasRaw[$i]['instrumento'] ?? '')),
            'monto' => round(floatval($salidasRaw[$i]['monto'] ?? 0), 2),
        );
    }

    $entradas = array();
    for ($i = 0; $i < count($entradasRaw); $i++) {
        $idcli = trim((string) ($entradasRaw[$i]['idcli'] ?? ''));
        $clienteNombre = trim((string) ($clientesById[$idcli] ?? ''));
        if ($clienteNombre === '') {
            $clienteNombre = trim((string) ($entradasRaw[$i]['nomcli'] ?? ''));
        }

        $entradas[] = array(
            'fecha' => $fechaCabecera,
            'cliente' => $clienteNombre,
            'cantidad' => '',
            'codigo' => '',
            'descrip' => trim((string) ($entradasRaw[$i]['descrip'] ?? '')),
            'codtarj' => strtoupper(trim((string) ($entradasRaw[$i]['codtarj'] ?? ''))),
            'instrumento' => trim((string) ($entradasRaw[$i]['instrumento'] ?? '')),
            'monto' => round(floatval($entradasRaw[$i]['monto'] ?? 0), 2),
        );
    }

    $mySql->Close();

    return getResultObject(true, '', array(
        'cabecera' => array(
            'id' => intval($idparent),
            'fecha' => $fechaCabecera,
            'codusua' => $codusuaCabecera,
            'cerrado' => $cerradoCabecera,
        ),
        'salidas' => $salidas,
        'entradas' => $entradas,
    ));
}

/**
 * Carga los medios de pago registrados en el saint.
 * @return array{status: bool, message: string, data: array}
 */
function saintLoadMediosPago()
{
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select
            t.codtarj,
            t.descrip,
            t.monto as tasa,
            t.tipotra as tipooper,
            t.impuestod as tasaigtf
        from
            satarj as t
        order by
            t.descrip";
    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    return getResultObject(true, '', $result);
}

/**
 * Guarda un documento del control de caja.
 * @param array $jsonParams
 * @return array{status: bool, message: string, data: array}
 */
function controlCajaSaveDocument($jsonParams)
{
    // Toma y valida los parametros.
    $r = $jsonParams['r'];

    if (!isset($jsonParams['d'])) {
        $d = array();
    } else {
        $d = $jsonParams['d'];
    }

    if ($r['fecha'] == '') {
        return getResultObject(false, 'Debe indicar una fecha');
    }

    if ($r['nrocaja'] == '0') {
        return getResultObject(false, 'Debe indicar un numero de caja');
    }

    if ($r['codtarj'] == '') {
        return getResultObject(false, 'Debe indicar un medio de pago');
    }

    if (count($d) == 0) {
        return getResultObject(false, 'No hay productos que registrar');
    }

    // Toma los valores de la cabecera.
    $id = $r['id'];
    $fecha = $r['fecha'];
    $nrocaja = $r['nrocaja'];
    $codtarj = $r['codtarj'];
    $tasa = $r['tasa'];
    $tipooper = $r['tipooper'];
    $tasaigtf = $r['tasaigtf'];

    // Conecta con el servidor e inicia una transaccion.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    if ($mySql->BeginTransaction() === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Si el registro es nuevo.
    if ($id == '') {
        // Busca el siguiente correlativo.
        $sqlCommand = "select t.id from caja as t order by t.id desc limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->RollbackTransaction();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        // Toma el valor del nuevo id.
        if (count($result) == 0) {
            $id = 1;
        } else {
            $id = intval($result[0]['id']) + 1;
        }

        $r['id'] = $id;

        // Guarda la cabecera.
        $sqlCommand =
            "insert into caja (
                id, fecha, nrocaja, codtarj,
                tasa, tipooper, tasaigtf) values (
                '$id', '$fecha', '$nrocaja', '$codtarj',
                '$tasa', '$tipooper', '$tasaigtf'
            )";
    } else {
        // Actualiza la cabecera.
        $sqlCommand =
            "update caja set
                fecha = '$fecha',
                nrocaja = '$nrocaja',
                codtarj = '$codtarj',
                tasa = '$tasa',
                tipooper = '$tipooper',
                tasaigtf = '$tasaigtf'
            where
                id = '$id'";
    }

    // Si hubo un error al realizar la consulta.
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->RollbackTransaction();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Elimina los registros anteriores del detalle del documento.
    $sqlCommand = "delete from cajadet where idparent = '$id'";

    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->RollbackTransaction();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Guarda el detalle del documento.
    for ($i = 0; $i < count($d); $i++) {
        // Busca el siguiente correlativo del detalle.
        $sqlCommand = "select t.id from cajadet as t order by t.id desc limit 1";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->RollbackTransaction();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        // Toma el valor del nuevo id.
        if (count($result) == 0) {
            $iddet = 1;
        } else {
            $iddet = intval($result[0]['id']) + 1;
        }

        $d[$i]['iditem'] = $iddet;
        $codprod = $d[$i]['codprod'];
        $descrip = $d[$i]['descrip'];
        $cantidad = $d[$i]['cantidad'];
        $tipoprecio = $d[$i]['tipoprecio'];
        $monto = $d[$i]['monto'];
        $precio1 = $d[$i]['precio1'];
        $precio2 = $d[$i]['precio2'];
        $precio3 = $d[$i]['precio3'];

        $sqlCommand =
            "insert into cajadet (
					id, idparent, codprod, descrip,
					cantidad, monto, precio1,
					precio2, precio3, tipoprecio)
				values (
					'$iddet', '$id', '$codprod', '$descrip',
					'$cantidad', '$monto', '$precio1',
					'$precio2', '$precio3', '$tipoprecio')";

        // Si hubo un error al realizar la consulta.
        if ($mySql->Query($sqlCommand) === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->RollbackTransaction();
            $mySql->Close();
            return getResultObject(false, $msg);
        }
    }

    // Finaliza la transaccion.
    if ($mySql->CommitTransaction() === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Termina la conexion con el servidor.
    $mySql->Close();

    $data['r'] = $r;
    $data['d'] = $d;

    return getResultObject(true, 'Registro guardado con exito', $data);
}

/**
 * Busca los documentos registrados para una fecha y una caja.
 * @param array $jsonParams
 * @return array
 */
function controlCajaBuscarBuscar($jsonParams)
{
    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Si desean buscar un documento especifico.
    if (isset($jsonParams['id'])) {
        $id = $jsonParams['id'];

        // Busca la cabecera.
        $sqlCommand = "select t.* from caja as t where t.id = '$id'";
        $r = $mySql->Query($sqlCommand);
        if ($r === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        if (count($r) == 0) {
            $mySql->Close();
            return getResultObject(false, "Numero de documento '$id' no existe");
        }

        // Busca el detalle.
        $sqlCommand = "select t.id as iditem, t.* from cajadet as t where t.idparent = '$id'";
        $d = $mySql->Query($sqlCommand);
        if ($d === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        $mySql->Close();

        $data['r'] = $r[0];
        $data['d'] = $d;

        return getResultObject(true, '', $data);
    } else {
        $where = '1 = 1';

        // Toma los parametros.
        if (isset($jsonParams['fecha'])) {
            $fecha = $jsonParams['fecha'];
            $where .= " and t.fecha = '$fecha'";
        } else {
            if (isset($jsonParams['desde']) && $jsonParams['desde'] != '') {
                $desde = $jsonParams['desde'];
                $where .= " and t.fecha >= '$desde'";
            }
            if (isset($jsonParams['hasta']) && $jsonParams['hasta'] != '') {
                $hasta = $jsonParams['hasta'];
                $where .= " and t.fecha <= '$hasta'";
            }
        }

        if (isset($jsonParams['nrocaja']) && $jsonParams['nrocaja'] != '0') {
            $nrocaja = $jsonParams['nrocaja'];
            $where .= " and t.nrocaja = '$nrocaja'";
        }

        if (isset($jsonParams['codtarj']) && $jsonParams['codtarj'] != '') {
            $codtarj = $jsonParams['codtarj'];
            $where .= " and t.codtarj = '$codtarj'";
        }

        $sqlCommand =
            "select
					t.id,
					t.id as iditem,
					lpad(t.id, 8, '0') as strid,
					t.nrocaja,
					t.codtarj,
					sum(td.monto) as total
				from
					caja as t
					left join cajadet as td
					on td.idparent = t.id
				where
					$where
				group by
					t.id
				order by
					t.id desc";
        $result = $mySql->Query($sqlCommand);
        if ($result === false) {
            $msg = $mySql->GetErrorMessage();
            $mySql->Close();
            return getResultObject(false, $msg);
        }

        $mySql->Close();

        $msg = strval(count($result)) . ' Registros encontrados';
        return getResultObject(true, $msg, $result);
    }
}

/**
 * Elimina un documento.
 * @param array $jsonParams
 * @return array
 */
function controlCajaDeleteDocument($jsonParams)
{
    // Toma el id del documento.
    $id = $jsonParams['id'];

    // Valida que no este vacio.
    if ($id == '') {
        return getResultObject(false, 'No hay un documento seleccionado');
    }

    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    // Inicia una transaccion.
    if ($mySql->BeginTransaction() === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Elimina el detalle.
    $sqlCommand = "delete from cajadet where idparent = '$id'";
    if ($mySql->Query($sqlCommand) === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->RollbackTransaction();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Elimina la cabecera.
    $sqlCommand = "delete from caja where id = '$id'";
    if ($mySql->Query($sqlCommand) === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->RollbackTransaction();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Finaliza la transaccion.
    if ($mySql->CommitTransaction() === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    // Termina la conexion con el servidor.
    $mySql->Close();

    return getResultObject(true, 'Registro eliminado con exito');
}

/**
 * Carga el resumen de transacciones agrupado por medio de pago para una fecha dada.
 * @param array $jsonParams Parámetros: fecha (requerido), nrocaja (opcional, '0' = todas).
 * @return array Resultado con status, message, data.
 */
function controlCajaLoadResumen($jsonParams)
{
    // Toma los parametros.
    $fecha = isset($jsonParams['fecha']) ? $jsonParams['fecha'] : '';
    $nrocaja = isset($jsonParams['nrocaja']) ? $jsonParams['nrocaja'] : '0';

    // Valida los campos requeridos.
    if ($fecha == '') {
        return getResultObject(false, 'Debe especificar una fecha');
    }

    // Establece la condicion de la consulta.
    $where = "c.fecha = '$fecha'";

    if ($nrocaja != '0') {
        $where .= " and c.nrocaja = '$nrocaja'";
    }

    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $sqlCommand =
        "select
				t3.*,
				(t3.monto - t3.totalmp) as diferencia
			from
				(select
					t2.codtarj,
					sum(t2.tmp1igtf) as totalprecio1,
					sum(t2.tmp2igtf) as totalprecio2,
					sum(t2.tmp3igtf) as totalprecio3,
					sum(t2.totalmpigtf) as totalmp,
					sum(t2.monto) as monto
				from
					(select
						t1.*,
						(t1.tmp1 + tmp2 + tmp3) as totalmp,
						round(((t1.tmp1 + t1.tmp2 + t1.tmp3) * t1.tasaigtf) / 100, 2) as totaligtf,
						round((t1.tmp1) + ((t1.tmp1 * t1.tasaigtf) / 100), 2) as tmp1igtf,
						round((t1.tmp2) + ((t1.tmp2 * t1.tasaigtf) / 100), 2) as tmp2igtf,
						round((t1.tmp3) + ((t1.tmp3 * t1.tasaigtf) / 100), 2) as tmp3igtf,
						round((t1.tmp1 + t1.tmp2 + t1.tmp3) + (((t1.tmp1 + t1.tmp2 + t1.tmp3) * t1.tasaigtf) / 100), 2) as totalmpigtf
					from
						(select
							t.*,
							if (t.tipooper = '0' and t.tasa > 0, round(t.tbsp1 / t.tasa, 2), round(t.tbsp1 * t.tasa, 2)) as tmp1,
							if (t.tipooper = '0' and t.tasa > 0, round(t.tbsp2 / t.tasa, 2), round(t.tbsp2 * t.tasa, 2)) as tmp2,
							if (t.tipooper = '0' and t.tasa > 0, round(t.tbsp3 / t.tasa, 2), round(t.tbsp3 * t.tasa, 2)) as tmp3
						from
							(select
								c.nrocaja,
								c.codtarj,
								if (c.tasa > 0, c.tasa, 1) as tasa,
								c.tipooper,
								c.tasaigtf,
								cd.cantidad,
								cd.monto,
								cd.tipoprecio,
								if (cd.tipoprecio = '1', round(cd.precio1 * cd.cantidad, 2), 0) as tbsp1,
								if (cd.tipoprecio = '2', round(cd.precio2 * cd.cantidad, 2), 0) as tbsp2,
								if (cd.tipoprecio = '3', round(cd.precio3 * cd.cantidad, 2), 0) as tbsp3
							from
								cajadet as cd
								left join caja as c
								on c.id = cd.idparent
							where
								$where) as t) as t1) as t2
				group by
					t2.codtarj) as t3";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $mySql->Close();

    return getResultObject(true, '', $result);
}

/**
 * Devuelve los datos detallados para el reporte de control de caja.
 * @param array $jsonParams Parámetros: desde, hasta, nrocaja, codtarj, tipoprecio, codigo.
 * @return array Resultado con status, message, data.
 */
function controlCajaReporteData($jsonParams)
{
    // Toma los parametros.
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';
    $nrocaja = isset($jsonParams['nrocaja']) ? $jsonParams['nrocaja'] : '0';
    $codtarj = isset($jsonParams['codtarj']) ? $jsonParams['codtarj'] : '';
    $tipoprecio = isset($jsonParams['tipoprecio']) ? $jsonParams['tipoprecio'] : '0';
    $codprod = isset($jsonParams['codprod']) ? $jsonParams['codprod'] : '';

    // Establece los filtros.
    $where = '1 = 1';

    if ($desde != '') {
        $where .= " and c.fecha >= '$desde'";
    }
    if ($hasta != '') {
        $where .= " and c.fecha <= '$hasta'";
    }
    if ($nrocaja != '0') {
        $where .= " and c.nrocaja = '$nrocaja'";
    }
    if ($codtarj != '') {
        $where .= " and c.codtarj = '$codtarj'";
    }
    if ($tipoprecio != '0') {
        $where .= " and cd.tipoprecio = '$tipoprecio'";
    }
    if ($codprod != '') {
        $where .= " and cd.codprod = '$codprod'";
    }

    // Conecta con la base de datos.
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mySql = new MySqlDataManager($dbInfo);

    if (!$mySql->IsConnected()) {
        return getResultObject(false, $mySql->GetErrorMessage());
    }

    $sqlCommand =
        "select
				c.fecha,
				c.nrocaja,
				c.codtarj,
				c.tasa,
				c.tipooper,
				c.tasaigtf,
				cd.codprod,
				cd.descrip,
				cd.cantidad,
				cd.monto,
				cd.tipoprecio,
				cd.precio1,
				cd.precio2,
				cd.precio3
			from
				cajadet as cd
				left join caja as c
				on c.id = cd.idparent
			where
				$where
			order by
				c.fecha,
				c.codtarj,
				cd.tipoprecio,
				cd.descrip";
    $result = $mySql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mySql->GetErrorMessage();
        $mySql->Close();
        return getResultObject(false, $msg);
    }

    $mySql->Close();

    $msg = strval(count($result)) . ' registros encontrados';
    return getResultObject(true, $msg, $result);
}

/**
 * Reporte de anulaciones por periodo.
 */
function saintAnulacionesPorPeriodo($jsonParams)
{
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';
    $usuario = isset($jsonParams['usuario']) ? $jsonParams['usuario'] : '0';
    $precio = isset($jsonParams['precio']) ? $jsonParams['precio'] : '0';
    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    if ($desde != '' && $desdeSql === false) {
        return getResultObject(false, 'Formato de fecha inválido en DESDE');
    }

    if ($hasta != '' && $hastaSql === false) {
        return getResultObject(false, 'Formato de fecha inválido en HASTA');
    }

    $where = "(d.tipofac = 'B' and d.otipo = 'A')";

    if ($desde != '') {
        $where .= " and d.fechae >= '$desdeSql 00:00:00'";
    }
    if ($hasta != '') {
        $where .= " and d.fechae < dateadd(day, 1, '$hastaSql')";
    }
    if ($usuario != '0') {
        $where .= " and exists (select 1 from safact as f where f.numerod = d.numerod and f.tipofac = 'A' and f.codusua = '$usuario')";
    }
    if ($precio != '0') {
        $where .= " and d.tipopvp = '$precio'";
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select
				convert(date, d.fechae) as fecha,
				(iif(d.tipofac = 'B' and d.otipo = 'A', d.onumero, d.numerod)) as ord,
				(iif(d.tipofac = 'B' and d.otipo = 'A', 'DEV' + coalesce(d.onumero, ''), 'FAC' + d.numerod)) as numerod,
                (iif(d.tipofac = 'B' and d.otipo = 'A', 'FAC' + d.onumero, (select coalesce(f.descrip, '') from safact as f where f.numerod = d.numerod and f.tipofac = 'A'))) as nomcli,
				d.cantidad,
				d.precio,
				round(d.cantidad * d.precio, 2) as total,
				d.coditem,
                coalesce(d.descrip1, '') as desitem,
				d.tipofac,
				coalesce(d.otipo, '') as otipo,
				d.tipopvp
			from
				saitemfac as d
			where
				$where
			order by
				ord,
				d.tipofac";

    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['nomcli', 'desitem']);

    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Reporte de facturacion por medios de pago.
 */
function saintMediosPago($jsonParams)
{
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';
    $codtarj = isset($jsonParams['codtarj']) ? $jsonParams['codtarj'] : '';
    $desdeSql = normalizeDate($desde);
    $hastaSql = normalizeDate($hasta);

    if ($desde != '' && $desdeSql === false) {
        return getResultObject(false, 'Formato de fecha inválido en DESDE');
    }

    if ($hasta != '' && $hastaSql === false) {
        return getResultObject(false, 'Formato de fecha inválido en HASTA');
    }

    $where = '1 = 1';

    if ($desde != '') {
        $where .= " and t.fechae >= '$desdeSql 00:00:00'";
    }
    if ($hasta != '') {
        $where .= " and t.fechae < dateadd(day, 1, '$hastaSql')";
    }
    if ($codtarj != '') {
        $where .= " and t.codtarj = '$codtarj'";
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select
				t.numerod as nrodoc,
				convert(date, t.fechae) as fecha,
				t.codtarj,
				coalesce(mp.descrip, '') as descrip,
				t.tipotra as tipooper,
				(t.monto - t.impuestod) as montobs,
				t.monto as montobsigtf,
				t.factor as tasa,
				t.montomex as montoexigtf,
				t.impuestod as igtf
			from
				saipavta as t
				left join satarj as mp on mp.codtarj = t.codtarj
			where
				$where
			order by
				t.fechae,
				t.codtarj";

    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['descrip']);

    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Libro de ventas saint.
 */
function saintLibroVentas($jsonParams)
{
    $ano = isset($jsonParams['ano']) ? $jsonParams['ano'] : date('Y');
    $mes = isset($jsonParams['mes']) ? $jsonParams['mes'] : date('m');
    $codigo = isset($jsonParams['codigo']) ? $jsonParams['codigo'] : '';

    $where = "year(fd.fechae) = '$ano' and month(fd.fechae) = '$mes'";

    if ($codigo != '') {
        $where .= " and fd.coditem = '$codigo'";
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select
				convert(date, fd.fechae) as fecha,
				(select f.codclie from safact as f where f.numerod = fd.numerod and f.tipofac = 'A') as codclie,
				case
					when fd.tipofac = 'B' and fd.otipo = 'A' then 'DEV' + coalesce(fd.onumero, '---')
					else 'FAC' + fd.numerod
				end as numero,
				fd.coditem as codprod,
                coalesce(fd.descrip1, '') as descrip,
				case
					when fd.tipofac = 'B' and fd.otipo = 'A' then fd.totalitem * -1
					else fd.totalitem
				end as total,
				case
					when fd.tipofac = 'B' and fd.otipo = 'A' then fd.cantidad * -1
					else fd.cantidad
				end as cantidad
			from
				saitemfac as fd
			where
				$where
			order by
				fd.fechae,
				fd.numerod";

    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['descrip']);

    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Carga la informacion de todas las duas registradas en un periodo.
 */
function saintCargaInfoDua($jsonParams)
{
    $tipoReporte = isset($jsonParams['tipo']) ? $jsonParams['tipo'] : '1';
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';
    $numeroDua = isset($jsonParams['numeroDua']) ? $jsonParams['numeroDua'] : '';

    if ($tipoReporte == '3' && $numeroDua == '') {
        return getResultObject(false, 'Debe indicar un numero de DUA');
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $missingTables = getMissingSqlServerTables($sqlServer, ['sacomp', 'saopei', 'saprod']);
    if (count($missingTables) > 0) {
        $msg = buildMissingSaintTablesMessage('Duas/Fianzas', $missingTables);
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlCommand =
        "select t.* from
			(select
				'COMPRA    ' as tipo, '1' as xtipo, t.codprov, t.numerod as numero, cast(t.fechae as date) as fecha,
				t.descrip as descrip, coalesce(t2.nro_de_dua, '') as dua,
				coalesce((select sum(d.cantidad) from saitemcom as d left join saprod_01 as p on p.codprod = d.coditem where d.tipocom = 'H' and d.numerod = t.numerod and p.rebaja_fianza = '1'), 0) as cantidad,
				coalesce(t2.monto_fianza, 0) as fianza
			from sacomp as t left join sacomp_01 as t2 on t2.numerod = t.numerod and t2.tipocom = t.tipocom
			where t.tipocom = 'H'
			union select
				'INVENTARIO' as tipo, '2' as xtipo, '' as codprov, t.numerod as numero, cast(t.fechae as date) as fecha,
				t.usomat as descrip, coalesce(t2.nro_de_dua, '') as dua,
				coalesce((select sum(d.cantidad) from saitemopi as d left join saprod_01 as p on p.codprod = d.coditem where d.tipoopi = 'O' and d.numerod = t.numerod and p.rebaja_fianza = '1'), 0) as cantidad,
				coalesce(t2.monto_fianza, 0) as fianza
			from saopei as t left join saopei_01 as t2 on t2.numerod = t.numerod and t2.tipoopi = t.tipoopi
			where t.tipoopi = 'O') as t
		order by t.fecha;";
    $sqlCommand = str_replace(
        ['sacomp_01', 'saopei_01', 'saprod_01'],
        ['sacomp', 'saopei', 'saprod'],
        $sqlCommand
    );
    $duas = $sqlServer->Query($sqlCommand);

    if ($duas === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $fianzaOriginal = 0;
    $cantidadOriginal = 0;
    for ($i = 0; $i < count($duas); $i++) {
        $duas[$i]['salidas'] = 0;
        $duas[$i]['facturado'] = 0;
        $duas[$i]['saldo'] = 0;
        if ($tipoReporte == '3' && $duas[$i]['dua'] == $numeroDua) {
            $fianzaOriginal = floatval($duas[$i]['fianza']);
            $cantidadOriginal = intval($duas[$i]['cantidad']);
        }
    }

    $sqlCommand =
        "select coalesce(t2.nro_de_dua, '') as dua, cast(t.fechae as date) as fecha, coalesce(t2.monto_fianza, 0) as fianza, t.coditem as codprod, p.descrip as descrip, sum(t.cantidad) as cantidad
		from saitemcom as t left join saprod as p on p.codprod = t.coditem left join sacomp_01 as t2 on t2.numerod = t.numerod and t2.tipocom = t.tipocom left join saprod_01 as p1 on p1.codprod = t.coditem
		where coalesce(t2.nro_de_dua, '') <> '' and coalesce(t2.monto_fianza, 0) > 0 and t.tipocom = 'H' and p1.rebaja_fianza = '1'
		group by t.coditem, cast(t.fechae as date), coalesce(t2.monto_fianza, 0), p.descrip, t2.nro_de_dua
		union select coalesce(t2.nro_de_dua, '') as dua, cast(t.fechae as date) as fecha, coalesce(t2.monto_fianza, 0) as fianza, t.coditem as codprod, p.descrip as descrip, sum(t.cantidad) as cantidad
		from saitemopi as t left join saprod as p on p.codprod = t.coditem left join saopei_01 as t2 on t2.numerod = t.numerod and t2.tipoopi = t.tipoopi left join saprod_01 as p1 on p1.codprod = t.coditem
		where coalesce(t2.nro_de_dua, '') <> '' and coalesce(t2.monto_fianza, 0) > 0 and t.tipoopi = 'O' and p1.rebaja_fianza = '1'
		group by t.coditem, cast(t.fechae as date), coalesce(t2.monto_fianza, 0), p.descrip, t2.nro_de_dua
		order by t.coditem, cast(t.fechae as date)";
    $sqlCommand = str_replace(
        ['sacomp_01', 'saopei_01', 'saprod_01'],
        ['sacomp', 'saopei', 'saprod'],
        $sqlCommand
    );
    $entradas = $sqlServer->Query($sqlCommand);

    if ($entradas === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $reporte = array();
    $ri = 0;
    $totalEntradas = count($entradas);
    $ei = 0;
    $codprod = '';
    $descrip = '';
    $saldoAnterior = 0;
    $salidas = array();
    $si = 0;
    $totalSalidas = 0;
    $reporteDua = array();
    $di = 0;

    while (true) {
        if ($ei < $totalEntradas) {
            $codprod = $entradas[$ei]['codprod'];
            $descrip = $entradas[$ei]['descrip'];
            $saldoAnterior = 0;
            $inventario = array();
            $ii = 0;
            $sqlCommand =
                "select t.coditem as codprod, descrip1 as descrip, month(t.fechae) as mes, year(t.fechae) as ano, sum(case when t.tipofac = 'B' and t.otipo = 'A' then t.cantidad * -1 else t.cantidad end) as cantidad
				from saitemfac as t left join saprod_01 as p on p.codprod = t.coditem where t.coditem = '$codprod' and p.rebaja_fianza = '1' group by t.coditem, t.descrip1, year(t.fechae), month(t.fechae)
				union select t.coditem as codprod, descrip1 as descrip, month(t.fechae) as mes, year(t.fechae) as ano, sum(t.cantidad) as cantidad
				from saitemopi as t where t.tipoopi = 'P' and coditem = '$codprod' group by t.coditem, t.descrip1, year(t.fechae), month(t.fechae)
				order by t.coditem, t.descrip1, year(t.fechae), month(t.fechae);";
            $salidas = $sqlServer->Query($sqlCommand);
            if ($salidas === false) {
                $msg = $sqlServer->GetErrorMessage();
                $sqlServer->Close();
                return getResultObject(false, $msg);
            }
            $si = 0;
            $totalSalidas = count($salidas);
        }

        while (($ei < $totalEntradas && $entradas[$ei]['codprod'] == $codprod) || $si < $totalSalidas) {
            if ($ei < $totalEntradas && $entradas[$ei]['codprod'] == $codprod) {
                $yearIn = intval(date('Y', strtotime($entradas[$ei]['fecha'])));
                $monthIn = intval(date('m', strtotime($entradas[$ei]['fecha'])));
            } else {
                $yearIn = 0;
                $monthIn = 0;
            }
            if ($si < $totalSalidas) {
                $yearOut = intval($salidas[$si]['ano']);
                $monthOut = intval($salidas[$si]['mes']);
                if ($yearIn > 0 && ($yearIn < $yearOut || ($yearIn == $yearOut && $monthIn <= $monthOut))) {
                    $toSave = 'E';
                } else {
                    $toSave = 'S';
                }
            } else {
                if ($ei < $totalEntradas && $entradas[$ei]['codprod'] == $codprod) {
                    $toSave = 'E';
                } else {
                    $toSave = '-';
                }
            }
            if ($toSave == '-') {
                break;
            }
            if ($toSave == 'E') {
                $inventario[$ii]['dua'] = $entradas[$ei]['dua'];
                $inventario[$ii]['cantidad'] = intval($entradas[$ei]['cantidad']);
                $ii++;
                $reporte[$ri]['codprod'] = $codprod;
                $reporte[$ri]['descrip'] = $entradas[$ei]['descrip'];
                $reporte[$ri]['year'] = intval(date('Y', strtotime($entradas[$ei]['fecha'])));
                $reporte[$ri]['month'] = intval(date('m', strtotime($entradas[$ei]['fecha'])));
                $reporte[$ri]['dua'] = $entradas[$ei]['dua'];
                $reporte[$ri]['saldoanterior'] = $saldoAnterior;
                $reporte[$ri]['entrada'] = intval($entradas[$ei]['cantidad']);
                $reporte[$ri]['salida'] = 0;
                $reporte[$ri]['saldo'] = intval($entradas[$ei]['cantidad']) + $saldoAnterior;
                $saldoAnterior = $reporte[$ri]['saldo'];
                $ri++;
                if ($tipoReporte == '3' && $entradas[$ei]['dua'] == $numeroDua) {
                    $found = false;
                    for ($k = 0; $k < $di; $k++) {
                        if ($reporteDua[$k]['codprod'] == $codprod) {
                            $found = true;
                            break;
                        }
                    }
                    if (!$found) {
                        $k = $di;
                        $di++;
                        $reporteDua[$k]['dua'] = $entradas[$ei]['dua'];
                        $reporteDua[$k]['codprod'] = $codprod;
                        $reporteDua[$k]['descrip'] = $entradas[$ei]['descrip'];
                        $reporteDua[$k]['entradas'] = 0;
                        $reporteDua[$k]['salidas'] = 0;
                    }
                    $reporteDua[$k]['entradas'] += intval($entradas[$ei]['cantidad']);
                }
                $ei++;
            } elseif ($toSave == 'S') {
                $cantidad = intval($salidas[$si]['cantidad']);
                $i = 0;
                $found = false;
                while ($i < $ii) {
                    if ($inventario[$i]['cantidad'] > 0) {
                        $found = true;
                        break;
                    }
                    $i++;
                }
                if ($found) {
                    $reporte[$ri]['codprod'] = $codprod;
                    $reporte[$ri]['descrip'] = $descrip;
                    $reporte[$ri]['year'] = intval($salidas[$si]['ano']);
                    $reporte[$ri]['month'] = intval($salidas[$si]['mes']);
                    $reporte[$ri]['dua'] = $inventario[$i]['dua'];
                    $reporte[$ri]['saldoanterior'] = $saldoAnterior;
                    $reporte[$ri]['entrada'] = 0;
                    if ($cantidad <= $inventario[$i]['cantidad']) {
                        $reporte[$ri]['salida'] = $cantidad;
                        $reporte[$ri]['saldo'] = $saldoAnterior - $cantidad;
                        $inventario[$i]['cantidad'] -= $cantidad;
                        $si++;
                    } else {
                        $reporte[$ri]['salida'] = $inventario[$i]['cantidad'];
                        $reporte[$ri]['saldo'] = $saldoAnterior - $inventario[$i]['cantidad'];
                        $salidas[$si]['cantidad'] -= $inventario[$i]['cantidad'];
                        $inventario[$i]['cantidad'] = 0;
                    }
                    $saldoAnterior = $reporte[$ri]['saldo'];
                    if ($tipoReporte == '3' && $inventario[$i]['dua'] == $numeroDua) {
                        $found = false;
                        for ($k = 0; $k < $di; $k++) {
                            if ($reporteDua[$k]['codprod'] == $codprod) {
                                $found = true;
                                break;
                            }
                        }
                        if (!$found) {
                            return getResultObject(false, 'Se encontro una salida antes que una entrada => ' . $codprod);
                        }
                        $reporteDua[$k]['salidas'] += $reporte[$ri]['salida'];
                    }
                    for ($j = 0; $j < count($duas); $j++) {
                        if ($duas[$j]['dua'] == $reporte[$ri]['dua']) {
                            $duas[$j]['salidas'] += $reporte[$ri]['salida'];
                            break;
                        }
                    }
                    $ri++;
                } else {
                    return getResultObject(false, 'No hay unidades disponibles para cubrir la salida => ' . $codprod);
                }
            }
        }
        if ($ei >= $totalEntradas && $si >= $totalSalidas) {
            break;
        }
    }

    for ($j = 0; $j < count($duas); $j++) {
        if ($duas[$j]['cantidad'] > 0) {
            $duas[$j]['facturado'] = ($duas[$j]['fianza'] * $duas[$j]['salidas']) / $duas[$j]['cantidad'];
            $duas[$j]['saldo'] = $duas[$j]['fianza'] - $duas[$j]['facturado'];
        }
    }

    if ($tipoReporte == 3) {
        for ($k = 0; $k < $di; $k++) {
            $reporteDua[$k]['fianza'] = round(($fianzaOriginal * $reporteDua[$k]['entradas']) / $cantidadOriginal, 2);
            $reporteDua[$k]['facturado'] = round(($reporteDua[$k]['fianza'] * $reporteDua[$k]['salidas']) / $reporteDua[$k]['entradas'], 2);
            $reporteDua[$k]['saldofianza'] = round(floatval($reporteDua[$k]['fianza'] - $reporteDua[$k]['facturado']), 2);
            $reporteDua[$k]['saldo'] = $reporteDua[$k]['entradas'] - $reporteDua[$k]['salidas'];
        }
    }

    $sqlServer->Close();

    if ($tipoReporte == '1') {
        return getResultObject(true, 'DUAs', $duas);
    } elseif ($tipoReporte == '2') {
        return getResultObject(true, 'Report', $reporte);
    } elseif ($tipoReporte == 3) {
        return getResultObject(true, 'Filtrado por DUA', $reporteDua);
    } else {
        return getResultObject(false, 'Tipo de reporte no válido');
    }
}

/**
 * Carga datos consolidados para el reporte DUAS y Fianzas.
 * Documentos desde SQL Server, datos DUA/Fianza y rebaja_fianza desde MySQL.
 * SOLO LECTURA - no modifica SQL Server.
 */
function invDuaFianzaLoad($jsonParams)
{
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';
    $numeroDua = isset($jsonParams['numeroDua']) ? $jsonParams['numeroDua'] : '';

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $missingTables = getMissingSqlServerTables($sqlServer, ['sacomp', 'saopei']);
    if (count($missingTables) > 0) {
        $msg = buildMissingSaintTablesMessage('Duas/Fianzas', $missingTables);
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $where = '1 = 1';
    if ($desde != '') {
        $where .= " and t.fechae >= '$desde'";
    }
    if ($hasta != '') {
        $where .= " and t.fechae < dateadd(day, 1, '$hasta')";
    }

    // Documentos desde SQL Server
    $sqlCommand = "
        select t.* from
            (select
                'COMPRA    ' as tipo, '1' as xtipo, t.codprov, t.numerod as numero,
                cast(t.fechae as date) as fecha, t.descrip as descrip
            from sacomp as t
            where t.tipocom = 'H' and $where
            union select
                'INVENTARIO' as tipo, '2' as xtipo, '' as codprov, t.numerod as numero,
                cast(t.fechae as date) as fecha, t.usomat as descrip
            from saopei as t
            where t.tipoopi = 'O' and $where) as t
        order by t.fecha;";

    $duas = $sqlServer->Query($sqlCommand);
    if ($duas === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    // Early return si no hay documentos
    if (count($duas) == 0) {
        $sqlServer->Close();
        return getResultObject(true, '', []);
    }

    // Inicializar campos por documento y recolectar numerod por tipo
    $numerosCom = [];
    $numerosOpi = [];
    foreach ($duas as &$doc) {
        $doc['dua'] = '';
        $doc['fianza'] = 0.0;
        $doc['cantidad'] = 0;
        $doc['facturado'] = 0.0;
        $doc['saldo'] = 0.0;
        if ($doc['xtipo'] == '1') {
            $numerosCom[] = "'" . escapeSqlLiteral($doc['numero']) . "'";
        } else {
            $numerosOpi[] = "'" . escapeSqlLiteral($doc['numero']) . "'";
        }
    }
    unset($doc);

    // Cargar productos con rebaja_fianza desde MySQL
    $dbInfoMysql = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfoMysql);
    if (!$mysql->IsConnected()) {
        $sqlServer->Close();
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlRebaja = "select codprod from inv_prod_arancel where rebaja_fianza = 1";
    $productosRebaja = $mysql->Query($sqlRebaja);
    $mapRebaja = [];
    if ($productosRebaja !== false) {
        foreach ($productosRebaja as $row) {
            $mapRebaja[$row['codprod']] = true;
        }
    }

    // --- BATCH: Items de todos los documentos en 1-2 consultas ---
    $docItems = [];
    $allCoditems = [];

    if (count($numerosCom) > 0) {
        $nums = implode(',', $numerosCom);
        $rows = $sqlServer->Query("select numerod, coditem, cantidad from saitemcom where tipocom = 'H' and numerod in ($nums)");
        if ($rows !== false) {
            foreach ($rows as $r) {
                $key = $r['numerod'] . '|1';
                if (!isset($docItems[$key])) {
                    $docItems[$key] = ['coditems' => [], 'rebajaCoditems' => [], 'rebajaCantidad' => 0];
                }
                $docItems[$key]['coditems'][] = $r['coditem'];
                if (isset($mapRebaja[$r['coditem']])) {
                    $docItems[$key]['rebajaCantidad'] += floatval($r['cantidad']);
                    $docItems[$key]['rebajaCoditems'][] = $r['coditem'];
                    $allCoditems[] = "'" . $r['coditem'] . "'";
                }
            }
        }
    }

    if (count($numerosOpi) > 0) {
        $nums = implode(',', $numerosOpi);
        $rows = $sqlServer->Query("select numerod, coditem, cantidad from saitemopi where tipoopi = 'O' and numerod in ($nums)");
        if ($rows !== false) {
            foreach ($rows as $r) {
                $key = $r['numerod'] . '|2';
                if (!isset($docItems[$key])) {
                    $docItems[$key] = ['coditems' => [], 'rebajaCoditems' => [], 'rebajaCantidad' => 0];
                }
                $docItems[$key]['coditems'][] = $r['coditem'];
                if (isset($mapRebaja[$r['coditem']])) {
                    $docItems[$key]['rebajaCantidad'] += floatval($r['cantidad']);
                    $docItems[$key]['rebajaCoditems'][] = $r['coditem'];
                    $allCoditems[] = "'" . $r['coditem'] . "'";
                }
            }
        }
    }

    // --- BATCH: Facturado total (saitemfac) para todos los coditems unicos ---
    $mapFacturado = [];
    if (count($allCoditems) > 0) {
        $codlist = implode(',', array_unique($allCoditems));
        $rows = $sqlServer->Query("
            select coditem,
                coalesce(sum(case when tipofac = 'B' and otipo = 'A' then cantidad * -1 else cantidad end), 0) as total
            from saitemfac
            where coditem in ($codlist)
            group by coditem");
        if ($rows !== false) {
            foreach ($rows as $r) {
                $mapFacturado[$r['coditem']] = floatval($r['total']);
            }
        }
    }

    $sqlServer->Close();

    // Asignar cantidad y facturado a cada documento
    foreach ($duas as &$doc) {
        $key = $doc['numero'] . '|' . $doc['xtipo'];
        if (isset($docItems[$key])) {
            $doc['cantidad'] = $docItems[$key]['rebajaCantidad'];
            $totalFacturado = 0.0;
            foreach ($docItems[$key]['rebajaCoditems'] as $ci) {
                if (isset($mapFacturado[$ci])) {
                    $totalFacturado += $mapFacturado[$ci];
                }
            }
            $doc['facturado'] = $totalFacturado;
        }
    }
    unset($doc);

    // Cargar datos DUA/Fianza desde MySQL
    $sqlMov = "select numerod, origen, nro_dua, monto_fianza from inv_movimientos";
    $movimientosExt = $mysql->Query($sqlMov);
    if ($movimientosExt === false) {
        $movimientosExt = [];
    }

    $mapMov = [];
    foreach ($movimientosExt as $row) {
        $key = $row['numerod'] . '|' . $row['origen'];
        $mapMov[$key] = $row;
    }

    $mysql->Close();

    // Merge: MySQL DUA/Fianza data
    foreach ($duas as &$doc) {
        $key = $doc['numero'] . '|' . ($doc['xtipo'] == '1' ? 'COM' : 'OPI');
        if (isset($mapMov[$key])) {
            $nroDuaMysql = trim($mapMov[$key]['nro_dua']);
            $montoFianzaMysql = floatval($mapMov[$key]['monto_fianza']);
            if ($nroDuaMysql != '') {
                $doc['dua'] = $nroDuaMysql;
            }
            if ($montoFianzaMysql > 0) {
                $doc['fianza'] = $montoFianzaMysql;
            }
        }
        $doc['saldo'] = $doc['fianza'] - $doc['facturado'];
    }
    unset($doc);

    // Filtrar por numero de DUA si se especifico
    if ($numeroDua != '') {
        $filtered = [];
        foreach ($duas as $item) {
            if (stripos($item['dua'], $numeroDua) !== false) {
                $filtered[] = $item;
            }
        }
        $duas = $filtered;
    }

    return getResultObject(true, '', $duas);
}

/**
 * Guarda el numero de dua y el monto de la fianza para un documento.
 */
function saintFianzasSave($jsonParams)
{
    $numero = isset($jsonParams['numero']) ? $jsonParams['numero'] : '';
    $xtipo = isset($jsonParams['xtipo']) ? $jsonParams['xtipo'] : '';
    $codprov = isset($jsonParams['codprov']) ? $jsonParams['codprov'] : '';
    $dua = isset($jsonParams['dua']) ? $jsonParams['dua'] : '';
    $fianza = isset($jsonParams['fianza']) ? $jsonParams['fianza'] : 0;

    if (floatval($fianza) < 0) {
        return getResultObject(false, 'El monto de la fianza debe ser cero (0) o un valor positivo');
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);

    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    if ($xtipo == '1') {
        $missingTables = getMissingSqlServerTables($sqlServer, ['sacomp']);
        if (count($missingTables) > 0) {
            $msg = buildMissingSaintTablesMessage('Duas/Fianzas', $missingTables);
            $sqlServer->Close();
            return getResultObject(false, $msg);
        }
    } elseif ($xtipo == '2') {
        $missingTables = getMissingSqlServerTables($sqlServer, ['saopei']);
        if (count($missingTables) > 0) {
            $msg = buildMissingSaintTablesMessage('Duas/Fianzas', $missingTables);
            $sqlServer->Close();
            return getResultObject(false, $msg);
        }
    }

    switch ($xtipo) {
        case '1':
            $sqlCommand = "select t.* from sacomp as t where t.numerod = '$numero' and t.tipocom = 'H'";
            break;
        case '2':
            $sqlCommand = "select t.* from saopei as t where t.numerod = '$numero' and t.tipoopi = 'O'";
            break;
        default:
            $sqlServer->Close();
            return getResultObject(false, 'Tipo de documento no valido');
    }

    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    if (count($result) == 0) {
        if ($xtipo == '1') {
            $sqlCommand = "insert into sacomp (codsucu, tipocom, numerod, codprov, nro_de_dua, monto_fianza) values ('0000', 'H', '$numero', '$codprov', '$dua', '$fianza')";
        } else {
            $sqlCommand = "insert into saopei (codsucu, tipoopi, numerod, nro_de_dua, monto_fianza) values ('0000', 'O', '$numero', '$dua', '$fianza')";
        }
    } else {
        if ($xtipo == '1') {
            $sqlCommand = "update sacomp set nro_de_dua = '$dua', monto_fianza = '$fianza' where numerod = '$numero' and tipocom = 'H'";
        } else {
            $sqlCommand = "update saopei set nro_de_dua = '$dua', monto_fianza = '$fianza' where numerod = '$numero' and tipoopi = 'O'";
        }
    }

    $result = $sqlServer->Query($sqlCommand);

    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();
    return getResultObject(true, 'Registro guardado con exito.');
}

/**
 * Carga la tabla de productos del saint.
 */
function saintLoadProductos($jsonParams)
{
    $coditem = '';
    $where = '1 = 1';
    if (isset($jsonParams['coditem']) && $jsonParams['coditem'] != '') {
        $coditem = $jsonParams['coditem'];
        $where = "t.codprod = '$coditem'";
    }
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }
    $sqlCommand = "select t.codprod as coditem, coalesce(t.descrip, '') as descripcion from saprod as t where $where order by t.codprod";
    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }
    $result = sanitizeSaintRowFields($result, ['descripcion']);
    $sqlServer->Close();
    if ($coditem != '' && count($result) == 0) {
        return getResultObject(false, 'Codigo de producto no registrado');
    }
    return getResultObject(true, '', $result);
}

/**
 * Busca el saldo anterior.
 */
function saintSaldoAnterior($jsonParams)
{
    $fecha = isset($jsonParams['fecha']) ? $jsonParams['fecha'] : '';
    $coditem = isset($jsonParams['coditem']) ? $jsonParams['coditem'] : '';
    if ($fecha == '') {
        $data[0]['cantidad'] = 0;
        return getResultObject(true, '', $data);
    }
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }
    $sqlCommand = "select sum(t1.cantidad) as cantidad from ( select coalesce(sum(t.cantidad), 0) as cantidad from saitemopi as t where t.coditem = '$coditem' and convert(date, t.fechae) < '$fecha' and t.tipoopi = 'O' union select coalesce(sum(t.cantidad), 0) as cantidad from saitemcom as t where t.coditem = '$coditem' and convert(date, t.fechae) < '$fecha' and t.tipocom = 'H' union select coalesce(sum(t.cantidad), 0) * -1 as cantidad from saitemopi as t where t.coditem = '$coditem' and convert(date, t.fechae) < '$fecha' and t.tipoopi = 'P' union select coalesce(sum(t.cantidad), 0) * -1 as cantidad from saitemcom as t where t.coditem = '$coditem' and convert(date, t.fechae) < '$fecha' and t.tipocom = 'I' union select coalesce(sum(t.cantidad), 0) * -1 as cantidad from (select case when df.tipofac = 'B' and df.otipo = 'A' then df.cantidad * -1 else df.cantidad end as cantidad from saitemfac as df where df.coditem = '$coditem' and convert(date, df.fechae) < '$fecha') as t ) as t1";
    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }
    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Busca el saldo anterior de todos los productos hasta una fecha.
 */
function saintSaldoAnteriorAll($jsonParams)
{
    $fecha = isset($jsonParams['fecha']) ? $jsonParams['fecha'] : '';
    $coditem = isset($jsonParams['coditem']) ? $jsonParams['coditem'] : '';

    if ($coditem != '') {
        $whereCodItem = "t.coditem = '$coditem'";
        $whereCodItemDF = "df.coditem = '$coditem'";
    } else {
        $whereCodItem = '1 = 1';
        $whereCodItemDF = '1 = 1';
    }

    if ($fecha == '') {
        $data[0]['cantidad'] = 0;
        return getResultObject(true, '', $data);
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand =
        "select t1.coditem, sum(t1.cantidad) as cantidad from (
            select t.coditem, coalesce(sum(t.cantidad), 0) as cantidad
            from saitemopi as t
            where $whereCodItem and convert(date, t.fechae) < '$fecha' and t.tipoopi = 'O'
            group by t.coditem
            union
            select t.coditem, coalesce(sum(t.cantidad), 0) as cantidad
            from saitemcom as t
            where $whereCodItem and convert(date, t.fechae) < '$fecha' and t.tipocom = 'H'
            group by t.coditem
            union
            select t.coditem, coalesce(sum(t.cantidad), 0) * -1 as cantidad
            from saitemopi as t
            where $whereCodItem and convert(date, t.fechae) < '$fecha' and t.tipoopi = 'P'
            group by t.coditem
            union
            select t.coditem, coalesce(sum(t.cantidad), 0) * -1 as cantidad
            from saitemcom as t
            where $whereCodItem and convert(date, t.fechae) < '$fecha' and t.tipocom = 'I'
            group by t.coditem
            union
            select df.coditem, coalesce(sum(case when df.tipofac = 'B' and df.otipo = 'A' then df.cantidad * -1 else df.cantidad end), 0) * -1 as cantidad
            from saitemfac as df
            where $whereCodItemDF and convert(date, df.fechae) < '$fecha'
            group by df.coditem
        ) as t1
        group by t1.coditem
        having sum(t1.cantidad) > 0";

    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $sqlServer->Close();
    return getResultObject(true, '', $result);
}

/**
 * Obtiene todas las entradas y salidas de inventario para el Libro de Inventario.
 * Los campos extendidos (fechallegada, vehiculo, arancel, valorcif, etc.)
 * se obtienen desde MySQL en lugar de SQL Server.
 */
function saintLibroInventarioESAll($jsonParams)
{
    $coditem = isset($jsonParams['coditem']) ? $jsonParams['coditem'] : '';
    $desde = isset($jsonParams['desde']) ? $jsonParams['desde'] : '';
    $hasta = isset($jsonParams['hasta']) ? $jsonParams['hasta'] : '';

    $whereCodItem = '1 = 1';
    $where = '1 = 1';

    if ($coditem != '') {
        $whereCodItem = "t.coditem = '$coditem'";
    }

    if ($desde != '') {
        $where .= " and convert(date, t.fechae) >= '$desde'";
    }

    if ($hasta != '') {
        $where .= " and convert(date, t.fechae) <= '$hasta'";
    }

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand = "
        select
            t1.numerod,
            t1.origen,
            convert(date, t1.fecha) as fecha,
            t1.coditem,
            t1.descripcion,
            t1.cantidad,
            t1.tipo
        from (
            select t.numerod, 'OPI' as origen, t.coditem, coalesce(t.descrip1, '') as descripcion, t.fechae as fecha, t.cantidad as cantidad, 'E' as tipo
            from saitemopi as t
            where $whereCodItem and t.tipoopi = 'O' and $where
            union all
            select t.numerod, 'COM' as origen, t.coditem, coalesce(t.descrip1, '') as descripcion, t.fechae as fecha, t.cantidad as cantidad, 'E' as tipo
            from saitemcom as t
            where $whereCodItem and t.tipocom = 'H' and $where
            union all
            select t.numerod, 'OPI' as origen, t.coditem, coalesce(t.descrip1, '') as descripcion, t.fechae as fecha, t.cantidad as cantidad, 'S' as tipo
            from saitemopi as t
            where $whereCodItem and t.tipoopi = 'P' and $where
            union all
            select t.numerod, 'COM' as origen, t.coditem, coalesce(t.descrip1, '') as descripcion, t.fechae as fecha, t.cantidad as cantidad, 'S' as tipo
            from saitemcom as t
            where $whereCodItem and t.tipocom = 'I' and $where
            union all
            select t.onumero as numerod, 'FAC' as origen, t.coditem, coalesce(t.descrip1, '') as descripcion, t.fechae as fecha,
                case when t.tipofac = 'B' and t.otipo = 'A' then t.cantidad * -1 else t.cantidad end as cantidad,
                'S' as tipo
            from saitemfac as t
            where $whereCodItem and $where
        ) as t1
        order by coditem, fecha, tipo";

    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['descripcion']);

    $sqlServer->Close();

    // Ahora enriquecemos con datos extendidos desde MySQL
    $dbInfoMysql = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfoMysql);
    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    // Obtener todos los códigos arancelarios de MySQL
    $sqlArancel = "select codprod, codigo_arancel from inv_prod_arancel";
    $aranceles = $mysql->Query($sqlArancel);
    if ($aranceles === false) {
        $aranceles = [];
    }
    $mapArancel = [];
    foreach ($aranceles as $row) {
        $mapArancel[$row['codprod']] = $row['codigo_arancel'];
    }

    // Obtener todos los movimientos extendidos de MySQL
    $sqlMov = "select numerod, origen, fechallegada, vehiculo, valorcif, impimport, tasaaduana, observ from inv_movimientos";
    $movimientosExt = $mysql->Query($sqlMov);
    if ($movimientosExt === false) {
        $movimientosExt = [];
    }
    $mapMov = [];
    foreach ($movimientosExt as $row) {
        $key = $row['numerod'] . '|' . $row['origen'];
        $mapMov[$key] = $row;
    }

    $mysql->Close();

    // Aplicar datos extendidos a cada fila
    for ($i = 0; $i < count($result); $i++) {
        $result[$i]['fechallegada'] = '';
        $result[$i]['vehiculo'] = '';
        $result[$i]['arancel'] = isset($mapArancel[$result[$i]['coditem']]) ? $mapArancel[$result[$i]['coditem']] : '';
        $result[$i]['valorcif'] = 0;
        $result[$i]['impimport'] = 0;
        $result[$i]['tasaaduana'] = 0;
        if ($result[$i]['tipo'] === 'E') {
            if ($result[$i]['origen'] === 'COM') {
                $result[$i]['observ'] = 'COMPRA';
            } else {
                $result[$i]['observ'] = 'AJUSTE UNIDAD DE VENTA';
            }
        } else if ($result[$i]['origen'] === 'COM') {
            $result[$i]['observ'] = 'ANULACION FACTURA DE COMPRA';
        } else if ($result[$i]['origen'] === 'FAC') {
            $f = $result[$i]['fecha'];
            $result[$i]['observ'] = 'VENTAS ' . ($f instanceof DateTimeInterface ? $f->format('Y-m') : substr((string) $f, 0, 7));
        } else {
            $result[$i]['observ'] = 'AJUSTE UNIDAD DE VENTA';
        }

        $key = $result[$i]['numerod'] . '|' . $result[$i]['origen'];
        if (isset($mapMov[$key])) {
            $result[$i]['fechallegada'] = $mapMov[$key]['fechallegada'];
            $result[$i]['vehiculo'] = $mapMov[$key]['vehiculo'];
            $result[$i]['valorcif'] = floatval($mapMov[$key]['valorcif']);
            $result[$i]['impimport'] = floatval($mapMov[$key]['impimport']);
            $result[$i]['tasaaduana'] = floatval($mapMov[$key]['tasaaduana']);
            $result[$i]['observ'] = $mapMov[$key]['observ'];
        }
    }

    return getResultObject(true, '', $result);
}

/**
 * Carga la lista de documentos de inventario/compras (cabecera)
 * desde SQL Server combinado con los datos extendidos de MySQL.
 */
function invCargasLoad($jsonParams)
{
    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $sqlCommand = "
        select
            'OPI' as origen,
            t.numerod,
            convert(varchar, t.fechae, 23) as fecha,
            '' as codprov,
            coalesce(t.usomat, '') as descrip
        from saopei as t
        where t.tipoopi = 'O'
        union all
        select
            'COM' as origen,
            t.numerod,
            convert(varchar, t.fechae, 23) as fecha,
            coalesce(t.codprov, '') as codprov,
            coalesce(t.descrip, '') as descrip
        from sacomp as t
        where t.tipocom = 'H'
        order by fecha desc";

    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['descrip']);
    $sqlServer->Close();

    // Combinar con datos extendidos de MySQL
    $dbInfoMysql = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfoMysql);
    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlMov = "select numerod, origen, fechallegada, vehiculo, valorcif, impimport, tasaaduana, observ, nro_dua, monto_fianza from inv_movimientos";
    $movimientosExt = $mysql->Query($sqlMov);
    if ($movimientosExt === false) {
        $movimientosExt = [];
    }

    $mapMov = [];
    foreach ($movimientosExt as $row) {
        $key = $row['numerod'] . '|' . $row['origen'];
        $mapMov[$key] = $row;
    }

    $mysql->Close();

    for ($i = 0; $i < count($result); $i++) {
        $key = $result[$i]['numerod'] . '|' . $result[$i]['origen'];
        if (isset($mapMov[$key])) {
            $result[$i]['fechallegada'] = $mapMov[$key]['fechallegada'];
            $result[$i]['vehiculo'] = $mapMov[$key]['vehiculo'];
            $result[$i]['valorcif'] = floatval($mapMov[$key]['valorcif']);
            $result[$i]['impimport'] = floatval($mapMov[$key]['impimport']);
            $result[$i]['tasaaduana'] = floatval($mapMov[$key]['tasaaduana']);
            $result[$i]['observ'] = $mapMov[$key]['observ'];
            $result[$i]['nro_dua'] = $mapMov[$key]['nro_dua'];
            $result[$i]['monto_fianza'] = floatval($mapMov[$key]['monto_fianza']);
            $result[$i]['tieneExtendidos'] = true;
        } else {
            $result[$i]['fechallegada'] = '';
            $result[$i]['vehiculo'] = '';
            $result[$i]['valorcif'] = 0;
            $result[$i]['impimport'] = 0;
            $result[$i]['tasaaduana'] = 0;
            $result[$i]['observ'] = '';
            $result[$i]['nro_dua'] = '';
            $result[$i]['monto_fianza'] = 0;
            $result[$i]['tieneExtendidos'] = false;
        }
    }

    return getResultObject(true, '', $result);
}

/**
 * Guarda los datos adicionales de un documento de inventario/compras en MySQL.
 */
function invCargasSave($jsonParams)
{
    $numerod = isset($jsonParams['numerod']) ? $jsonParams['numerod'] : '';
    $origen = isset($jsonParams['origen']) ? $jsonParams['origen'] : '';
    $fechallegada = isset($jsonParams['fechallegada']) ? $jsonParams['fechallegada'] : '';
    $vehiculo = isset($jsonParams['vehiculo']) ? $jsonParams['vehiculo'] : '';
    $valorcif = isset($jsonParams['valorcif']) ? floatval($jsonParams['valorcif']) : 0;
    $impimport = isset($jsonParams['impimport']) ? floatval($jsonParams['impimport']) : 0;
    $tasaaduana = isset($jsonParams['tasaaduana']) ? floatval($jsonParams['tasaaduana']) : 0;
    $observ = isset($jsonParams['observ']) ? $jsonParams['observ'] : '';
    $nro_dua = isset($jsonParams['nro_dua']) ? $jsonParams['nro_dua'] : '';
    $monto_fianza = isset($jsonParams['monto_fianza']) ? floatval($jsonParams['monto_fianza']) : 0;

    if ($numerod == '' || $origen == '') {
        return getResultObject(false, 'Debe indicar el numero de documento y el origen');
    }

    if (!in_array($origen, ['OPI', 'COM'], true)) {
        return getResultObject(false, 'Origen invalido');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfo);
    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $numerodSql = escapeSqlLiteral($numerod);
    $origenSql = escapeSqlLiteral($origen);
    $vehiculoSql = escapeSqlLiteral($vehiculo);
    $observSql = escapeSqlLiteral($observ);
    $nroDuaSql = escapeSqlLiteral($nro_dua);
    $fechallegadaSql = $fechallegada != '' ? "'$fechallegada'" : 'NULL';

    $sqlCommand = "
        insert into inv_movimientos (numerod, origen, fechallegada, vehiculo, valorcif, impimport, tasaaduana, observ, nro_dua, monto_fianza)
        values ('$numerodSql', '$origenSql', $fechallegadaSql, '$vehiculoSql', $valorcif, $impimport, $tasaaduana, '$observSql', '$nroDuaSql', $monto_fianza)
        on duplicate key update
            fechallegada = values(fechallegada),
            vehiculo = values(vehiculo),
            valorcif = values(valorcif),
            impimport = values(impimport),
            tasaaduana = values(tasaaduana),
            observ = values(observ),
            nro_dua = values(nro_dua),
            monto_fianza = values(monto_fianza)";

    if ($mysql->Query($sqlCommand) === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Datos guardados con exito');
}

/**
 * Carga los productos con su codigo arancelario desde MySQL.
 */
function invProdArancelLoad($jsonParams)
{
    $texto = isset($jsonParams['text']) ? $jsonParams['text'] : '';

    $dbInfo = getSqlDbInfo(SAINT_DB);
    $sqlServer = new SqlServerDataManager($dbInfo);
    if (!$sqlServer->IsConnected()) {
        return getResultObject(false, $sqlServer->GetErrorMessage());
    }

    $where = '1 = 1';
    if ($texto != '') {
        $textoSql = escapeSqlLiteral($texto);
        $where = "(t.codprod like '%$textoSql%' or t.descrip like '%$textoSql%')";
    }

    $sqlCommand = "select t.codprod, coalesce(t.descrip, '') as descrip from saprod as t where $where order by t.codprod";
    $result = $sqlServer->Query($sqlCommand);
    if ($result === false) {
        $msg = $sqlServer->GetErrorMessage();
        $sqlServer->Close();
        return getResultObject(false, $msg);
    }

    $result = sanitizeSaintRowFields($result, ['descrip']);
    $sqlServer->Close();

    // Combinar con codigos arancelarios de MySQL
    $dbInfoMysql = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfoMysql);
    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlArancel = "select codprod, codigo_arancel, rebaja_fianza from inv_prod_arancel";
    $aranceles = $mysql->Query($sqlArancel);
    if ($aranceles === false) {
        $aranceles = [];
    }

    $mapArancel = [];
    $mapRebaja = [];
    foreach ($aranceles as $row) {
        $mapArancel[$row['codprod']] = $row['codigo_arancel'];
        $mapRebaja[$row['codprod']] = $row['rebaja_fianza'];
    }

    $mysql->Close();

    for ($i = 0; $i < count($result); $i++) {
        $result[$i]['codigo_arancel'] = isset($mapArancel[$result[$i]['codprod']]) ? $mapArancel[$result[$i]['codprod']] : '';
        $result[$i]['rebaja_fianza'] = isset($mapRebaja[$result[$i]['codprod']]) ? $mapRebaja[$result[$i]['codprod']] : '0';
    }

    return getResultObject(true, '', $result);
}

/**
 * Guarda el codigo arancelario de un producto en MySQL.
 */
function invProdArancelSave($jsonParams)
{
    $codprod = mb_substr(isset($jsonParams['codprod']) ? $jsonParams['codprod'] : '', 0, 20);
    $codigoArancel = mb_substr(isset($jsonParams['codigo_arancel']) ? $jsonParams['codigo_arancel'] : '', 0, 20);
    $rebajaFianza = isset($jsonParams['rebaja_fianza']) ? ($jsonParams['rebaja_fianza'] == '1' ? 1 : 0) : 0;

    if ($codprod == '') {
        return getResultObject(false, 'Debe indicar el codigo del producto');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MySqlDataManager($dbInfo);
    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $codprodSql = escapeSqlLiteral($codprod);
    $codigoArancelSql = escapeSqlLiteral($codigoArancel);

    $sqlCommand = "
        insert into inv_prod_arancel (codprod, codigo_arancel, rebaja_fianza)
        values ('$codprodSql', '$codigoArancelSql', $rebajaFianza)
        on duplicate key update
            codigo_arancel = values(codigo_arancel),
            rebaja_fianza = values(rebaja_fianza)";

    if ($mysql->Query($sqlCommand) === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Datos guardados con exito');
}

/**
 * instrumentosLoad.
 * Carga la informacion de los instrumentos registrados.
 * @return array
 */
function instrumentosLoad($jsonParams)
{
    // Si envian el parametro 'text', se busca por descripcion, sino se cargan todos los registros
    if (isset($jsonParams['text'])) {
        $text = $jsonParams['text'];
        $where = "t.descripcion like '%$text%'";
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlCommand = "select t.* from instrumentos as t";
    if (isset($where)) {
        $sqlCommand .= " where $where";
    }
    $sqlCommand .= " order by t.descripcion";
    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, '', $result);
}

/**
 * instrumentosSave.
 * Guarda un nuevo instrumento o actualiza uno existente.
 * @return array
 */
function instrumentosSave($jsonParams)
{
    // Toma los parametros individuales.
    $id = $jsonParams['id'];
    $descripcion = $jsonParams['descripcion'];
    $codtarj = $jsonParams['codtarj'];

    // Valida los parametros requeridos.
    if ($descripcion == '') {
        return getResultObject(false, 'La descripcion es requerida');
    }
    if ($codtarj == '') {
        return getResultObject(false, 'El codigo de tarjeta es requerido');
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    // Inicia una transaccion.
    if (!$mysql->BeginTransaction()) {
        $mysql->Close();
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    if ($id == '') {
        // Busca el correlativo del nuevo registro.
        $sqlCommand = "select t.id from instrumentos as t order by t.id desc limit 1";
        $result = $mysql->Query($sqlCommand);
        if ($result === false) {
            $mysql->RollbackTransaction();
            $msg = $mysql->GetErrorMessage();
            $mysql->Close();
            return getResultObject(false, $msg);
        }

        if (count($result) == 0) {
            $id = 1;
        } else {
            $id = intval($result[0]['id']) + 1;
        }

        // Si no se envio un id, se asume que es un nuevo registro y se inserta.
        $sqlCommand = "insert into instrumentos (id, descripcion, codtarj) values ('$id', '$descripcion', '$codtarj')";
    } else {
        // Si se envio un id, se actualiza el registro existente.
        $sqlCommand = "update instrumentos set descripcion = '$descripcion', codtarj = '$codtarj' where id = '$id'";
    }

    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->RollbackTransaction();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    if (!$mysql->CommitTransaction()) {
        $mysql->RollbackTransaction();
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Registro guardado con éxito', ['id' => $id]);
}

/**
 * instrumentosDelete.
 * Elimina un instrumento registrado.
 * @return array
 */
function instrumentosDelete($jsonParams)
{
    $id = $jsonParams['id'];
    saveLog($id);

    if ($id == '') {
        return getResultObject(false, 'El id del instrumento es requerido');
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlCommand = "delete from instrumentos where id = '$id'";
    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Registro eliminado con éxito');
}

/**
 * bancosLoad.
 * Carga la informacion de los bancos registrados.
 * @return array
 */
function bancosLoad($jsonParams)
{
    // Si envian el parametro 'text', se busca por nombre, sino se cargan todos los registros
    if (isset($jsonParams['text'])) {
        $text = $jsonParams['text'];
        $where = "t.nombre like '%$text%'";
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlCommand = "select t.* from bancos as t";
    if (isset($where)) {
        $sqlCommand .= " where $where";
    }
    $sqlCommand .= " order by t.nombre";
    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, '', $result);
}

/**
 * bancosSave.
 * Guarda un nuevo banco o actualiza uno existente.
 * @return array
 */
function bancosSave($jsonParams)
{
    // Toma los parametros individuales.
    $id = $jsonParams['id'];
    $nombre = $jsonParams['nombre'];

    // Valida los parametros requeridos.
    if ($nombre == '') {
        return getResultObject(false, 'El nombre es requerido');
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    // Inicia una transaccion.
    if (!$mysql->BeginTransaction()) {
        $mysql->Close();
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    // Valida que no exista otro registro con el mismo nombre.
    $sqlCommand = "select t.* from bancos as t where t.nombre = '$nombre'";
    if ($id != '') {
        $sqlCommand .= " and t.id <> '$id'";
    }
    $result = $mysql->Query($sqlCommand);

    if ($result === false) {
        $mysql->RollbackTransaction();
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    if (count($result) > 0) {
        $mysql->RollbackTransaction();
        $mysql->Close();
        return getResultObject(false, 'Ya existe un banco registrado con este mismo nombre');
    }

    if ($id == '') {
        // Busca el correlativo del nuevo registro.
        $sqlCommand = "select t.id from bancos as t order by t.id desc limit 1";
        $result = $mysql->Query($sqlCommand);
        if ($result === false) {
            $mysql->RollbackTransaction();
            $msg = $mysql->GetErrorMessage();
            $mysql->Close();
            return getResultObject(false, $msg);
        }

        if (count($result) == 0) {
            $id = 1;
        } else {
            $id = intval($result[0]['id']) + 1;
        }

        // Si no se envio un id, se asume que es un nuevo registro y se inserta.
        $sqlCommand = "insert into bancos (id, nombre) values ('$id', '$nombre')";
    } else {
        // Si se envio un id, se actualiza el registro existente.
        $sqlCommand = "update bancos set nombre = '$nombre' where id = '$id'";
    }

    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $mysql->RollbackTransaction();
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    // Finaliza la transaccion.
    if (!$mysql->CommitTransaction()) {
        $msg = $mysql->GetErrorMessage();
        $mysql->RollbackTransaction();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Registro guardado con éxito', ['id' => $id]);
}

/**
 * bancosDelete.
 * Elimina un banco registrado.
 * @return array
 */
function bancosDelete($jsonParams)
{
    $id = $jsonParams['id'];
    saveLog($id);

    if ($id == '') {
        return getResultObject(false, 'El id del banco es requerido');
    }

    $dbInfo = getMysqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    $sqlCommand = "delete from bancos where id = '$id'";
    $result = $mysql->Query($sqlCommand);
    if ($result === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();
    return getResultObject(true, 'Registro eliminado con éxito');
}

/**
 * clientesLoad
 * Carga los clientes registrados o busca con un texto en el nombre.
 * @params jsonParams['text'] (opcional) texto para buscar en el nombre del cliente.
 * @return array
 */
function clientesLoad($jsonParams)
{
    // Si envian el parametro 'text', se busca por nombre, sino se cargan todos los registros
    if (isset($jsonParams['text'])) {
        $text = $jsonParams['text'];
        $where = "t.nombre like '%$text%'";
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_CXC);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $sqlCommand = "select t.* from clientes as t";
    if (isset($where)) {
        $sqlCommand .= " where $where";
    }
    $sqlCommand .= " order by t.nombre";
    $r = $conn->Query($sqlCommand);

    if ($r === false) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $conn->Close();

    return getResultObject(true, '', $r);
}


/**
 * Guarda un cliente.
 * @param array $jsonParams
 * @return array
 */
function clientesSave($jsonParams)
{
    $id = $jsonParams['id'];
    $nombre = $jsonParams['nombre'];
    $esp = normalizeBooleanInteger($jsonParams['esp']);

    // Valida los campos requeridos.
    if ($nombre == '') {
        return getResultObject(false, 'Debe indicar el nombre del cliente');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_CXC);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Inicia la transaccion.
    if (!$conn->BeginTransaction()) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Valida que no exista otro registro con el mismo nombre.
    $sqlCommand =
        "select
            t.*
        from
            clientes as t
        where
            t.nombre = '$nombre'";
    if ($id != '') {
        $sqlCommand .= " and t.id <> '$id'";
    }
    $result = $conn->Query($sqlCommand);

    if ($result === false) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    if (count($result) > 0) {
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, 'Ya existe un cliente registrado con este mismo nombre');
    }

    // Si no tiene correlativo.
    if ($id == '') {
        // Busca el siguiente correlativo.
        $sqlCommand = "select t.id from clientes as t order by t.id desc limit 1;";
        $result = $conn->Query($sqlCommand);

        if ($result === false) {
            $conn->RollbackTransaction();
            $conn->Close();
            return getResultObject(false, $conn->GetErrorMessage());
        }

        if (count($result) == 0) {
            $id = 1;
        } else {
            $id = intval($result[0]['id']) + 1;
        }

        // Agrega el nuevo registro.
        $sqlCommand =
            "insert into clientes (
                id, nombre, esp)
            values (
                '$id', '$nombre', '$esp');";
    } else {
        // Actualiza el registro.
        $sqlCommand =
            "update clientes set
                nombre = '$nombre',
                esp = '$esp'
            where
                id = '$id'";
    }

    if ($conn->Query($sqlCommand) === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    // Finaliza la transaccion.
    if ($conn->CommitTransaction() === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    $conn->Close();

    $data['id'] = $id;
    return getResultObject(true, 'Registro guardado con exito', $data);
}


/**
 * Elimina un cliente.
 * @param array $jsonParams
 * @return array
 */
function clientesDelete($jsonParams)
{
    $id = $jsonParams['id'];

    if (!isset($id) || $id == '') {
        return getResultObject(false, 'Sin codigo de registro');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_CXC);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Inicia la transaccion.
    if (!$conn->BeginTransaction()) {
        $conn->Close();
        return getResultObject(false, $conn->GetErrorMessage());
    }

    // Valida que el cliente no tenga registrada ninguna transaccion.
    $sqlCommand = "select t.id from cxc as t where t.idcli = '$id' limit 1";
    $result = $conn->Query($sqlCommand);
    if ($result === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if (count($result) > 0) {
        $msg = 'Este cliente tiene transacciones registradas, no se puede eliminar';
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    $sqlCommand = "delete from clientes where id = '$id'";
    if ($conn->Query($sqlCommand) === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    // Finaliza la transaccion.
    if ($conn->CommitTransaction() === false) {
        $msg = $conn->GetErrorMessage();
        $conn->RollbackTransaction();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    $conn->Close();

    return getResultObject(true, 'Registro eliminado con exito');
}

/**
 * changeTempPassword
 * Cambia la contraseña temporal de un usuario por una nueva contraseña.
 * @param array $jsonParams
 * @return array
 */
function changeTempPassword($jsonParams)
{
    $userId = $jsonParams['userId'];
    $newPassword = $jsonParams['newPassword'];

    if ($userId == '' || $newPassword == '') {
        return getResultObject(false, 'Faltan datos requeridos');
    }

    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $mysql = new MysqlDataManager($dbInfo);

    if (!$mysql->IsConnected()) {
        return getResultObject(false, $mysql->GetErrorMessage());
    }

    // Calcula el hash del password.
    $pwdHashed = hash("sha3-512", $newPassword);

    // Actualiza la contraseña del usuario y desactiva el flag de contraseña temporal.
    $sqlCommand = "update usuarios set pwd = '$pwdHashed', changepwd = 0 where id = '$userId'";
    if ($mysql->Query($sqlCommand) === false) {
        $msg = $mysql->GetErrorMessage();
        $mysql->Close();
        return getResultObject(false, $msg);
    }

    $mysql->Close();

    return getResultObject(true, 'Contraseña cambiada con éxito');
}

/**
 * Envia un correo electronico para recuperacion de contrasena.
 * El correo contiene un codigo que el usuario debe ingresar en el sistema
 * para autorizar el cambio de contrasena.
 * Utiliza PHPMailer (libreria: https://github.com/PHPMailer/PHPMailer).
 *
 * ============================================================
 * INSTALACION DE LA LIBRERIA (REQUERIDO)
 * ============================================================
 * La libreria PHPMailer se instala via Composer en el servidor:
 *
 *   1. Asegurate de tener Composer instalado (https://getcomposer.org)
 *   2. Abre una terminal en la carpeta del backend:
 *        cd C:\xampp\htdocs\smartsoft\saivernet
 *   3. Ejecuta:
 *        composer install
 *      o si ya existe el vendor/:
 *        composer update
 *
 *   En PRODUCCION, el directorio vendor/ debe subirse al servidor
 *   o ejecutar "composer install --no-dev" alli.
 *
 *   RUTA de la libreria una vez instalada:
 *     ./vendor/phpmailer/phpmailer/src/PHPMailer.php
 *     ./vendor/phpmailer/phpmailer/src/SMTP.php
 *     ./vendor/phpmailer/phpmailer/src/Exception.php
 *
 * ============================================================
 * CONFIGURACION REQUERIDA (valores de ejemplo)
 * ============================================================
 *   Host SMTP:       mail.tudominio.com
 *   Puerto SMTP:     587 (TLS) o 465 (SSL)
 *   Usuario SMTP:    no-reply@tudominio.com
 *   Contrasena SMTP: (la contrasena del correo)
 *   Seguridad:       tls (recomendado) o ssl
 *   Correo From:     no-reply@tudominio.com
 *   Nombre From:     SaiverNet
 *   Logo email:      ./assets/saiver_icon.png
 *
 *   Estos valores deben definirse en el bloque "CONFIG SMTP" abajo.
 *
 * ============================================================
 * @param array $params Campos requeridos:
 *   - email:     string  Correo del destinatario
 *   - userName:  string  Nombre del usuario
 *   - resetCode: string  Codigo que el usuario debe ingresar en el sistema
 * @return array{status: bool, message: string, data: array}
 */
function sendPasswordResetEmail($params)
{
    // ---------- TOMA VALORES ----------
    $email = isset($params['email']) ? trim((string) $params['email']) : '';

    // ---------- VALIDA CAMPOS ----------
    if ($email === '') {
        return getResultObject(false, 'Debe indicar el correo electronico del destinatario');
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return getResultObject(false, 'El formato del correo electronico no es valido');
    }

    // ---------- VERIFICA QUE EL CORREO EXISTA EN LA BD ----------
    $dbInfo = getMySqlDbInfo(SMARTSOFT_DB);
    $conn = new MySqlDataManager($dbInfo);

    if (!$conn->IsConnected()) {
        return getResultObject(false, $conn->GetErrorMessage());
    }

    $emailSql = escapeSqlLiteral($email);
    $sqlCommand = "select t.nombre, t.nickname from usuarios as t where t.email = '$emailSql' limit 1";
    $usuario = $conn->Query($sqlCommand);

    if ($usuario === false) {
        $msg = $conn->GetErrorMessage();
        $conn->Close();
        return getResultObject(false, $msg);
    }

    if (count($usuario) === 0) {
        $conn->Close();
        return getResultObject(false, 'El correo electronico no se encuentra registrado en el sistema');
    }

    $userName = trim((string) ($usuario[0]['nombre'] ?? $usuario[0]['nickname'] ?? $email));
    $conn->Close();

    // ---------- GENERA CODIGO ALEATORIO DE 6 DIGITOS ----------
    $resetCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

    // ---------- GUARDA EL CODIGO EN data/codes.json ----------
    $codesDir = dirname(codes);
    if (!is_dir($codesDir)) {
        mkdir($codesDir, 0755, true);
    }

    $codesData = array();
    if (file_exists(codes)) {
        $existing = file_get_contents(codes);
        $decoded = json_decode($existing, true);
        if (is_array($decoded)) {
            $codesData = $decoded;
        }
    }

    $codesData[$email] = array(
        'code' => $resetCode,
        'created_at' => date('Y-m-d H:i:s'),
    );

    file_put_contents(codes, json_encode($codesData, JSON_PRETTY_PRINT));

    // ---------- INCLUYE PHPMailer ----------
    require_once __DIR__ . '/vendor/autoload.php';

    // ---------- CONFIG SMTP (MODIFICAR SEGUN TU PROVEEDOR) ----------
    $smtpHost = 'mail.almacenadorasaiver.com';          // Ej: smtp.gmail.com, mail.tudominio.com
    $smtpPort = 587;                                    // 587 (TLS) o 465 (SSL)
    $smtpUser = 'soporte@almacenadorasaiver.com';       // Correo SMTP
    $smtpPass = 'Sopor2026$';                           // Contrasena SMTP
    $smtpSecure = 'tls';                                // 'tls' o 'ssl'
    $fromEmail = 'soporte@almacenadorasaiver.com';      // Correo que aparece como remitente
    $fromName = 'SaiverNet';                            // Nombre que aparece como remitente
    $logoPath = __DIR__ . '/assets/saiver_icon.png';    // Ruta del logo

    // ---------- CONSTRUYE MENSAJE HTML ----------
    $subject = 'Recuperacion de contrasena - SaiverNet';

    $htmlBody = <<<HTML
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Recuperacion de contrasena</title>
    </head>
    <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:'Segoe UI',Arial,sans-serif;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9;">
            <tr>
                <td align="center" style="padding:40px 20px;">
                    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.08);overflow:hidden;">
                        <!-- HEADER -->
                        <tr>
                            <td style="background:linear-gradient(135deg,#1a3a5c,#2a6496);padding:30px 40px;text-align:center;">
                                <img src="cid:saiver_icon" alt="SaiverNet" width="80" height="80" style="border-radius:50%;border:3px solid rgba(255,255,255,0.3);display:block;margin:0 auto 15px;">
                                <h1 style="color:#ffffff;font-size:24px;margin:0;font-weight:600;letter-spacing:1px;">SAIVERNET</h1>
                                <p style="color:rgba(255,255,255,0.8);font-size:14px;margin:5px 0 0;">Sistema de Gestion Empresarial</p>
                            </td>
                        </tr>
                        <!-- BODY -->
                        <tr>
                            <td style="padding:40px 40px 30px;">
                                <p style="color:#333;font-size:16px;margin:0 0 20px;">Hola, <strong>$userName</strong>:</p>
                                <p style="color:#555;font-size:15px;line-height:1.6;margin:0 0 25px;">
                                    Hemos recibido una solicitud para restablecer la contrasena de tu cuenta en <strong>SaiverNet</strong>.
                                    Para continuar, ingresa el siguiente codigo en el sistema:
                                </p>
                                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 30px;">
                                    <tr>
                                        <td align="center" style="background:#f0f4f8;border:2px dashed #2a6496;border-radius:12px;padding:20px 50px;">
                                            <span style="font-family:'Courier New',monospace;font-size:36px;font-weight:700;color:#1a3a5c;letter-spacing:8px;">$resetCode</span>
                                        </td>
                                    </tr>
                                </table>
                                <p style="color:#555;font-size:14px;line-height:1.6;margin:0 0 15px;">
                                    Si no solicitaste este cambio, ignora este mensaje. El codigo expirara en <strong>24 horas</strong> por seguridad.
                                </p>
                            </td>
                        </tr>
                        <!-- DIVIDER -->
                        <tr>
                            <td style="padding:0 40px;">
                                <hr style="border:none;border-top:1px solid #e8e8e8;margin:0;">
                            </td>
                        </tr>
                        <!-- FOOTER -->
                        <tr>
                            <td style="padding:25px 40px;text-align:center;">
                                <p style="color:#999;font-size:12px;margin:0 0 5px;">
                                    &copy; 2026 SaiverNet. Todos los derechos reservados.
                                </p>
                                <p style="color:#bbb;font-size:11px;margin:0;">
                                    Este es un mensaje automatico, por favor no respondas a este correo.
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    HTML;

    $altBody = "Hola, $userName:\n\n"
        . "Hemos recibido una solicitud para restablecer la contrasena de tu cuenta en SaiverNet.\n\n"
        . "Para continuar, ingresa el siguiente codigo en el sistema:\n"
        . "$resetCode\n\n"
        . "Si no solicitaste este cambio, ignora este mensaje.\n\n"
        . "&copy; 2026 SaiverNet.";

    // ---------- ENVIA CORREO ----------
    $mail = new PHPMailer(true);

    try {
        $mail->isSMTP();
        $mail->Host = $smtpHost;
        $mail->SMTPAuth = true;
        $mail->Username = $smtpUser;
        $mail->Password = $smtpPass;
        $mail->SMTPSecure = $smtpSecure;
        $mail->Port = $smtpPort;
        $mail->CharSet = 'UTF-8';
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($email, $userName);
        $mail->Subject = $subject;
        $mail->isHTML(true);
        $mail->Body = $htmlBody;
        $mail->AltBody = $altBody;

        if (file_exists($logoPath)) {
            $mail->addEmbeddedImage($logoPath, 'saiver_icon', 'saiver_icon.png');
        }

        $mail->send();

        return getResultObject(true, 'Correo enviado exitosamente');
    } catch (Exception $e) {
        $errorMsg = 'Error al enviar el correo: ' . $mail->ErrorInfo;
        saveLog($errorMsg);
        return getResultObject(false, $errorMsg);
    } catch (Throwable $e) {
        $errorMsg = 'Error inesperado al enviar el correo: ' . $e->getMessage();
        saveLog($errorMsg);
        return getResultObject(false, $errorMsg);
    }
}