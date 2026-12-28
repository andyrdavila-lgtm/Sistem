FROM python:3.11-slim

# Instalar dependencias del sistema para ODBC (método moderno para Debian 12+)
RUN apt-get update && \
    apt-get install -y curl gnupg2 && \
    # Descargar y agregar la clave de Microsoft usando el método moderno
    curl -sSL https://packages.microsoft.com/keys/microsoft.asc -o /usr/share/keyrings/microsoft.asc && \
    # Agregar el repositorio usando el método con keyring
    echo "deb [signed-by=/usr/share/keyrings/microsoft.asc] https://packages.microsoft.com/debian/11/prod bullseye main" > /etc/apt/sources.list.d/mssql-release.list && \
    apt-get update && \
    ACCEPT_EULA=Y apt-get install -y msodbcsql18 unixodbc-dev unixodbc && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Establecer directorio de trabajo
WORKDIR /app

# Copiar requirements e instalar dependencias Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar aplicación
COPY . .

# No ejecutar como root
RUN useradd --create-home --uid 10001 app && chown -R app:app /app
USER app

# Exponer puerto
EXPOSE 8080

# Comando para ejecutar
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:8080", "--threads", "8", "--timeout", "120"]
