FROM mcr.microsoft.com/devcontainers/typescript-node:5-26-trixie

RUN rm -f /etc/apt/sources.list.d/yarn.list \
    && apt-get update \
    && apt-get install -y tzdata wget curl netbase libatomic1 \
    && rm -rf /var/lib/apt/lists/*

# Establecer la zona horaria de Lima, Perú
ENV TZ=America/Lima

# Opcional: Verificar la zona horaria establecida
RUN echo $TZ && date

# Opcional: Fijar exactamente Node 26.15.0 si la imagen trae otra subversión
RUN su node -c "source /usr/local/share/nvm/nvm.sh && nvm install 26.15.0 && nvm alias default 26.15.0"

# Instalar NestJS CLI de forma global
RUN npm install -g @nestjs/cli

# Antigravity CLI (binario 'agy')
RUN su node -c "curl -fsSL https://antigravity.google/cli/install.sh | bash"
ENV PATH="/home/node/.local/bin:${PATH}"

WORKDIR /app

RUN npm install @prisma/client@7 @prisma/adapter-pg@7 dotenv
RUN npm install -D prisma@7

ENV DEVCONTAINER=true



# Comandos habituales en NestJS:
# npm run start:dev
# npm run build
# agy -c --dangerously-skip-permissions