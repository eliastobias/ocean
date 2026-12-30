<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$host = '127.0.0.1';
$db   = 'oceandb';
$user = 'root';
$pass = ''; // Senha padrão do XAMPP

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Erro de conexão com o MySQL (oceandb): ' . $e->getMessage()
    ]);
    exit;
}

// Verifica automaticamente se a coluna `id` existe; se não existir, cria
try {
    $checkCol = $pdo->query("SHOW COLUMNS FROM `sonar` LIKE 'id'")->fetch();
    if (!$checkCol) {
        $pdo->exec("ALTER TABLE `sonar` ADD `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST");
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Erro ao verificar/preparar a tabela `sonar`: ' . $e->getMessage()
    ]);
    exit;
}

$action = $_GET['action'] ?? '';
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

$columns = [
    'COL 1', 'COL 2', 'COL 3', 'COL 4', 'COL 5', 'COL 6',
    'COL 7', 'COL 8', 'COL 9', 'COL 10', 'COL 11', 'COL 12'
];

$maxLengths = [
    'COL 1' => 7,
    'COL 2' => 24,
    'COL 3' => 17,
    'COL 4' => 11,
    'COL 5' => 14,
    'COL 6' => 20,
    'COL 7' => 16,
    'COL 8' => 13,
    'COL 9' => 19,
    'COL 10' => 22,
    'COL 11' => 13,
    'COL 12' => 17
];

function sanitizeValue($value, $maxLen) {
    if ($value === null) return null;
    $str = trim((string)$value);
    if ($str === '') return null;
    return mb_substr($str, 0, $maxLen, 'UTF-8');
}

try {
    if ($action === 'list') {
        $stmt = $pdo->query("SELECT * FROM `sonar` ORDER BY `id` DESC");
        echo json_encode([
            'success' => true,
            'data' => $stmt->fetchAll()
        ]);

    } elseif ($action === 'create') {
        if (!is_array($input)) {
            throw new Exception('Dados inválidos enviados para inserção.');
        }

        // Suporta tanto 1 registro (objeto) quanto inserção em lote (lista de objetos)
        $rows = isset($input[0]) && is_array($input[0]) ? $input : [$input];

        $colsSql = implode(', ', array_map(fn($c) => "`$c`", $columns));
        $placeholders = implode(', ', array_map(fn($i) => ":col_$i", array_keys($columns)));
        $stmt = $pdo->prepare("INSERT INTO `sonar` ($colsSql) VALUES ($placeholders)");

        $pdo->beginTransaction();
        $insertedCount = 0;

        foreach ($rows as $row) {
            foreach ($columns as $i => $col) {
                $val = sanitizeValue($row[$col] ?? null, $maxLengths[$col]);
                $stmt->bindValue(":col_$i", $val, $val === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
            }
            $stmt->execute();
            $insertedCount++;
        }

        $pdo->commit();

        echo json_encode([
            'success' => true,
            'inserted' => $insertedCount,
            'lastId' => $pdo->lastInsertId()
        ]);

    } elseif ($action === 'update') {
        $id = $input['id'] ?? null;
        if (!$id) {
            throw new Exception('ID do registro não informado para alteração.');
        }

        $setSql = implode(', ', array_map(fn($i, $c) => "`$c` = :col_$i", array_keys($columns), $columns));
        $stmt = $pdo->prepare("UPDATE `sonar` SET $setSql WHERE `id` = :id");

        foreach ($columns as $i => $col) {
            $val = sanitizeValue($input[$col] ?? null, $maxLengths[$col]);
            $stmt->bindValue(":col_$i", $val, $val === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
        }
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        $stmt->execute();

        echo json_encode(['success' => true]);

    } elseif ($action === 'delete') {
        $id = $input['id'] ?? null;
        if (!$id) {
            throw new Exception('ID do registro não informado para exclusão.');
        }

        $stmt = $pdo->prepare("DELETE FROM `sonar` WHERE `id` = :id");
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        $stmt->execute();

        echo json_encode(['success' => true]);

    } else {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Ação inválida ou não especificada.']);
    }
} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ]);
}
