module.exports = {
  apps: [
    {
      name: 'buildtrack-api',
      cwd: __dirname,
      script: 'apps/api/dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 4000,
      },
    },
    {
      name: 'buildtrack-web',
      cwd: __dirname,
      script: 'npm',
      args: 'run --workspace=@buildtrack/web start',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        API_INTERNAL_URL: 'http://127.0.0.1:4000',
      },
    },
  ],
};
