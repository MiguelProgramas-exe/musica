-- =========================================================
-- Banco de dados: Loja de Instrumentos Musicais
-- Requer MySQL 8.0.16+ (para as restrições CHECK funcionarem)
-- =========================================================
DROP DATABASE IF EXISTS loja_instrumentos;
CREATE DATABASE loja_instrumentos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE loja_instrumentos;

-- Usuários do sistema (admin ou comum). A senha é guardada como HASH (bcrypt).
CREATE TABLE usuarios (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL,
  tipo        ENUM('admin', 'comum') NOT NULL DEFAULT 'comum',
  criado_em   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Categorias de instrumentos (Cordas, Percussão...)
CREATE TABLE categorias (
  id    INT AUTO_INCREMENT PRIMARY KEY,
  nome  VARCHAR(50) NOT NULL UNIQUE
);

-- Instrumentos: cada um pertence a UMA categoria (relação N:1)
CREATE TABLE instrumentos (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nome          VARCHAR(100) NOT NULL,
  preco         DECIMAL(10,2) NOT NULL,
  estoque       INT NOT NULL DEFAULT 0,
  categoria_id  INT NOT NULL,
  CONSTRAINT chk_preco_positivo   CHECK (preco >= 0),
  CONSTRAINT chk_estoque_positivo CHECK (estoque >= 0),
  CONSTRAINT fk_instrumento_categoria FOREIGN KEY (categoria_id)
    REFERENCES categorias(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT   -- não deixa apagar categoria que tem instrumentos
);

-- Pedidos: cada pedido pertence a UM usuário (relação N:1)
CREATE TABLE pedidos (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id   INT NOT NULL,
  data_pedido  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pedido_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios(id)
    ON DELETE RESTRICT   -- não deixa apagar usuário que tem pedidos
);

-- Itens do pedido: resolve a relação N:N entre pedidos e instrumentos
CREATE TABLE itens_pedido (
  pedido_id       INT NOT NULL,
  instrumento_id  INT NOT NULL,
  quantidade      INT NOT NULL,
  preco_unitario  DECIMAL(10,2) NOT NULL, -- preço NO MOMENTO da compra (histórico)
  PRIMARY KEY (pedido_id, instrumento_id),
  CONSTRAINT chk_quantidade_positiva CHECK (quantidade > 0),
  CONSTRAINT chk_preco_unit_positivo CHECK (preco_unitario >= 0),
  CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id)
    REFERENCES pedidos(id)
    ON DELETE CASCADE,   -- apagar o pedido apaga seus itens
  CONSTRAINT fk_item_instrumento FOREIGN KEY (instrumento_id)
    REFERENCES instrumentos(id)
    ON DELETE RESTRICT   -- não deixa apagar instrumento que já foi vendido
);
