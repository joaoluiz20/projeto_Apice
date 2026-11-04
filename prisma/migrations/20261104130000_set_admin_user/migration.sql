-- Promove o usuário principal a administrador (vê todos os leads).
UPDATE "User" SET "role" = 'admin' WHERE lower("email") = lower('joaoluizpedroso1@outlook.com');
