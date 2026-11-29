.PHONY: help install db down api web build test lint

help:
	@echo "make install  install all workspace dependencies"
	@echo "make db       start Postgres in Docker (localhost:5432)"
	@echo "make down     stop Postgres (data stays in its volume)"
	@echo "make api      start the backend  (http://localhost:3000, watch mode)"
	@echo "make web      start the frontend (http://localhost:4200)"
	@echo "make build    build api and web"
	@echo "make test     run api and web unit tests"
	@echo "make lint     lint the api"

install:
	npm install

db:
	docker compose up -d

down:
	docker compose down

api:
	npm run dev:api

web:
	npm run dev:web

build:
	npm run build

test:
	npm test

lint:
	npm run lint
