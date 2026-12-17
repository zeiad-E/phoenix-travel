-- Runs once, when the Postgres data volume is first created.
-- Creates the database used by the backend integration tests, next to the main one.
CREATE DATABASE phoenix_test;
