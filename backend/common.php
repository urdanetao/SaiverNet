<?php
/**
 * Definición de constantes.
 */
define('log_filename', './log/log.txt');
define('codes', __DIR__ . '/data/codes.json');

/**
 * Guarda un mensaje de sucesos en un archivo.
 * @param mixed $message
 * @return void
 */
function saveLog($message)
{
    // Obtener la fecha y hora actual en el formato yyyy-mm-dd hh:nn
    $fechaHora = date('Y-m-d H:i');

    // Formatear la cadena con la fecha y hora
    $logEntry = "[$fechaHora] $message" . PHP_EOL;

    // Abrir el archivo log.txt en modo de añadir (append)
    $archivo = fopen(log_filename, 'a');

    // Escribir la cadena en el archivo
    fwrite($archivo, $logEntry);

    // Cerrar el archivo
    fclose($archivo);
}

/**
 * Genera un UUID (Identificador Único Universal).
 * @return string UUID generado.
 */
function getUID()
{
    // Genera un UUID versión 4 (aleatorio)
    $data = random_bytes(16);

    // Establece los bits de versión (0100) y variante (10)
    $data[6] = chr(ord($data[6]) & 0x0f | 0x40);
    $data[8] = chr(ord($data[8]) & 0x3f | 0x80);

    // Convierte los bytes a formato hexadecimal y añade los guiones
    $uuid = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));

    return $uuid;
}

// Guarda un registro en la tabla log usando un objeto MySqlDataManager y un arreglo asociativo
// con 'accion' y 'descripcion'.
function saveAction($conn, $params)
{
    // Establece la zona horaria local de Colombia
    date_default_timezone_set('America/Bogota');
    // Obtiene el siguiente id
    $sql = "select t.id from actividad as t order by id desc limit 1;";
    $result = $conn->Query($sql);
    if ($result === false) {
        return false;
    }
    if (count($result) == 0) {
        $id = 1;
    } else {
        $id = intval($result[0]['id']) + 1;
    }

    $fecha = date('Y-m-d');
    $hora = date('H:i');
    $idusu = '0';
    $accion = $params['accion'];
    $descripcion = addslashes($params['descripcion']);

    $sqlInsert = "insert into actividad (id, fecha, hora, idusu, accion, descripcion) values (" .
        "'$id', '$fecha', '$hora', '$idusu', '$accion', '$descripcion');";
    $insertResult = $conn->Query($sqlInsert);
    return $insertResult !== false;
}

/**
 * Normaliza los valores tipo fecha para las comparaciones en las consultas.
 * @param mixed $value
 * @return bool|string
 */
function normalizeDate($value)
{
    $value = trim((string) $value);
    if ($value === '')
        return '';
    $formats = ['Y-m-d', 'd/m/Y', 'd-m-Y', 'Y/m/d'];
    foreach ($formats as $format) {
        $date = DateTime::createFromFormat($format, $value);
        if ($date !== false && $date->format($format) === $value) {
            return $date->format('Y-m-d');
        }
    }
    return false;
}
;

/**
 * Normaliza los valores booleanos a enteros (0 o 1).
 * @param mixed $data
 * @return string
 */
function normalizeBooleanInteger($data)
{
    if (
        (gettype($data) == 'boolean' && $data) ||
        (gettype($data) == 'integer' && $data == 1) ||
        (gettype($data) == 'string' && ($data == 'true' || $data == '1'))
    ) {
        return '1';
    } else {
        return '0';
    }
}

/**
 * Devuelve un arreglo asociativo con la estructura: status, message, data.
 * @param bool $status Indica si la operación se realizó correctamente.
 * @param string $message Mensaje que devuelve la operación solicitada.
 * @param array $data Datos que retorna la operación solicitada.
 * @return array{status: bool, message: string, data: array}
 */
function getResultObject($status, $message, $data = [])
{
    return array('status' => $status, 'message' => $message, 'data' => $data);
}