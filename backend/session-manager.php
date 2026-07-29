<?php

/**
 * Clase SessionManager para gestionar sesiones personalizadas sin usar $_SESSION
 * 
 * Cada sesión se almacena en un archivo individual: data/sessions/{sessionId}.json
 * Esto elimina la contención por escrituras concurrentes.
 */
class SessionManager
{
    // Constantes para rutas de archivos
    private const SESSIONS_DIR = __DIR__ . '/data/sessions/';
    private const LOG_FILE = __DIR__ . '/log/session_log.txt';
    // Si se define en 0, la sesion no expira por tiempo.
    private const SESSION_TTL_SECONDS = 0;
    // Si se define en 0, la sesion no expira por inactividad.
    private const SESSION_IDLE_TIMEOUT_SECONDS = 0;

    public function __construct()
    {
        // Migración única: convertir sessions.json a archivos individuales
        $oldFile = __DIR__ . '/data/sessions.json';
        if (file_exists($oldFile)) {
            try {
                $content = file_get_contents($oldFile);
                if ($content !== false) {
                    $sessions = json_decode($content, true);
                    if (is_array($sessions)) {
                        foreach ($sessions as $session) {
                            if (isset($session['sessionId']) && is_string($session['sessionId'])) {
                                $this->SaveSessionFile($session['sessionId'], $session);
                            }
                        }
                    }
                }
                @unlink($oldFile);
            } catch (Throwable $e) {
                $this->SaveLog("Error durante la migración de sesiones: " . $e->getMessage());
            }
        }
    }

    /**
     * Genera un token único UUID de 32 caracteres hexadecimales
     * @return string Token UUID único
     */
    private function BuildToken(): string
    {
        // Generar 16 bytes aleatorios
        $data = random_bytes(16);

        // Formatear como UUID v4
        $data[6] = chr(ord($data[6]) & 0x0f | 0x40); // versión 4
        $data[8] = chr(ord($data[8]) & 0x3f | 0x80); // variante RFC 4122

        return sprintf(
            '%08s-%04s-%04s-%04s-%12s',
            bin2hex(substr($data, 0, 4)),
            bin2hex(substr($data, 4, 2)),
            bin2hex(substr($data, 6, 2)),
            bin2hex(substr($data, 8, 2)),
            bin2hex(substr($data, 10, 6))
        );
    }

    /**
     * Retorna la ruta al archivo de una sesión.
     * @param string $sessionId
     * @return string
     */
    private function GetSessionFilePath(string $sessionId): string
    {
        return self::SESSIONS_DIR . $sessionId . '.json';
    }

    /**
     * Guarda una sesión en su archivo individual.
     * @param string $sessionId
     * @param array $sessionData
     * @return void
     */
    private function SaveSessionFile(string $sessionId, array $sessionData): void
    {
        try {
            if (!is_dir(self::SESSIONS_DIR)) {
                mkdir(self::SESSIONS_DIR, 0700, true);
            }

            $path = $this->GetSessionFilePath($sessionId);
            $json = json_encode($sessionData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

            if ($json === false) {
                $this->SaveLog("Error al serializar la sesión: " . $sessionId);
                return;
            }

            $result = file_put_contents($path, $json, LOCK_EX);

            if ($result === false) {
                $this->SaveLog("Error al escribir el archivo de sesión: " . $path);
            } else {
                @chmod($path, 0600);
            }
        } catch (Throwable $e) {
            $this->SaveLog("Excepción al guardar sesión: " . $e->getMessage());
        }
    }

    /**
     * Elimina el archivo de una sesión.
     * @param string $sessionId
     * @return void
     */
    private function DeleteSessionFile(string $sessionId): void
    {
        $path = $this->GetSessionFilePath($sessionId);
        if (file_exists($path)) {
            @unlink($path);
        }
    }

    /**
     * Guarda un mensaje de log en el archivo de log
     * @param string $log Mensaje a guardar en el log
     * @return void
     */
    private function SaveLog(string $log): void
    {
        try {
            // Crear el directorio si no existe
            $directory = dirname(self::LOG_FILE);
            if (!is_dir($directory)) {
                mkdir($directory, 0700, true);
            }

            // Formatear el mensaje con timestamp
            $timestamp = date('Y-m-d H:i:s');
            $logMessage = "[{$timestamp}] SessionManager: {$log}" . PHP_EOL;

            // Escribir al archivo de log
            file_put_contents(self::LOG_FILE, $logMessage, FILE_APPEND | LOCK_EX);

        } catch (Throwable $e) {
            // Si no podemos escribir al log, al menos intentar escribir al error log del sistema
            error_log("SessionManager SaveLog Error: " . $e->getMessage());
        }
    }

    /**
     * Verifica si un id de sesión está activo.
     * @param string $sessionId Id de la sesión a verificar.
     * @return bool true si la sesión está activa, false en caso contrario
     */
    public function isActive(string $sessionId): bool
    {
        $sessionId = trim($sessionId);
        if ($sessionId === '') {
            return false;
        }

        return file_exists($this->GetSessionFilePath($sessionId));
    }

    /**
     * Obtiene los datos de una sesión activa.
     * @param string $sessionId Id de la sesión.
     * @return array|null Array con datos de la sesión o null si no existe.
     */
    public function getSession(string $sessionId): ?array
    {
        $sessionId = trim($sessionId);
        if ($sessionId === '') {
            return null;
        }

        $path = $this->GetSessionFilePath($sessionId);
        if (!file_exists($path)) {
            return null;
        }

        $content = file_get_contents($path);
        if ($content === false) {
            return null;
        }

        $data = json_decode($content, true);
        return is_array($data) ? $data : null;
    }

    /**
     * Inicia una nueva sesión
     * @param array $company Información de la empresa.
     * @param array $user Información del usuario para la sesión.
     * @return array Información de la nueva sesión creada
     */
    public function StartSession(array $company, array $user): array
    {
        $newToken = $this->BuildToken();
        $now = time();

        // Evita persistir campos sensibles del usuario.
        $safeUser = $user;
        unset($safeUser['pwd']);

        // Crea la nueva sesion.
        $newSession = array(
            'sessionId' => $newToken,
            'company' => $company,
            'user' => $safeUser,
            'createdAt' => $now,
            'lastActivityAt' => $now,
            'expiresAt' => self::SESSION_TTL_SECONDS > 0 ? $now + self::SESSION_TTL_SECONDS : 0,
        );

        $this->SaveSessionFile($newToken, $newSession);

        return $newSession;
    }

    /**
     * Cierra una sesión específica.
     * No generar error si no se encuentra el token (según especificación)
     * @param string $token Token de la sesión a cerrar
     * @return void
     */
    public function CloseSession(string $token): void
    {
        $token = trim($token);
        if ($token === '') {
            return;
        }

        $this->DeleteSessionFile($token);
    }
}
