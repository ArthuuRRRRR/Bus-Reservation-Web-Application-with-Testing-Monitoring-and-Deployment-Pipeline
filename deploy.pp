$project_dir = 'C:/dev/projet_test_2'
$deploy_dir = 'C:/deploy/reservation-bus'
$powershell = 'C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe'
$npm_cmd = 'C:/Program Files/nodejs/npm.cmd'
$runtime_port = '3100'
$runtime_db = "${deploy_dir}/data/bus.sqlite"


file { [
  'C:/deploy',
  $deploy_dir,
  "${deploy_dir}/data",
  "${deploy_dir}/logs",
]:
  ensure => directory,
}


exec { 'copy application files':
  command => "\"${powershell}\" -NoProfile -ExecutionPolicy Bypass -Command \"\$items = @('src','public','db','package.json','package-lock.json'); foreach (\$item in \$items) { Copy-Item -Path (Join-Path '${project_dir}' \$item) -Destination '${deploy_dir}' -Recurse -Force }\"",
  require => File[$deploy_dir],
}

exec { 'install production dependencies':
  command => "\"${npm_cmd}\" install --omit=dev",
  cwd     => $deploy_dir,
  creates => "${deploy_dir}/node_modules",
  require => Exec['copy application files'],
}


file { "${deploy_dir}/start-app.ps1":
  ensure  => file,
  content => "\$port = '${runtime_port}'\n\$dbPath = '${runtime_db}'\n\$existing = Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { \$_.CommandLine -like \"*reservation-bus*src\\\\server.js*\" }\nforeach (\$process in \$existing) {\n  Stop-Process -Id \$process.ProcessId -Force\n}\n\$command = \"\$env:PORT='\$port'; \$env:DB_PATH='\$dbPath'; node src/server.js\"\nStart-Process -FilePath '${powershell}' -ArgumentList '-NoProfile', '-Command', \$command -WorkingDirectory '${deploy_dir}' -WindowStyle Hidden\n",
  require => Exec['install production dependencies'],
}

exec { 'start deployed application':
  command => "\"${powershell}\" -NoProfile -ExecutionPolicy Bypass -File ${deploy_dir}/start-app.ps1",
  unless  => "\"${powershell}\" -NoProfile -Command \"if (Get-NetTCPConnection -LocalPort ${runtime_port} -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }\"",
  require => File["${deploy_dir}/start-app.ps1"],
}
