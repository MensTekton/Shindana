<?php
declare(strict_types=1);
$cfg = is_file(__DIR__.'/config.php') ? require __DIR__.'/config.php' : null;
$secure=!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off';
if(!$secure&&!in_array((string)($_SERVER['REMOTE_ADDR']??''),['127.0.0.1','::1'],true)){$host=preg_replace('/[^A-Za-z0-9.\-:]/','',(string)($_SERVER['HTTP_HOST']??''));if($host!==''){header('Location: https://'.$host.(string)($_SERVER['REQUEST_URI']??'/'),true,301);exit;}}
$message=''; $done=false;
function esc(string $v): string { return htmlspecialchars($v, ENT_QUOTES|ENT_SUBSTITUTE, 'UTF-8'); }
if (!is_array($cfg)) { $message='Copy config.example.php to config.php and enter your cPanel MySQL settings first.'; }
else {
  try {
    $pdo=new PDO('mysql:host='.($cfg['db_host']??'localhost').';dbname='.$cfg['db_name'].';charset=utf8mb4',$cfg['db_user'],$cfg['db_password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $n=(int)$pdo->query("SELECT COUNT(*) FROM users WHERE role='admin'")->fetchColumn();
    if($n>0){$done=true;$message='The first Shindana administrator is already set up. Continue to the portal and sign in.';}
    elseif($_SERVER['REQUEST_METHOD']==='POST'){
      $name=trim((string)($_POST['name']??''));$email=strtolower(trim((string)($_POST['email']??'')));$password=(string)($_POST['password']??'');
      if(!hash_equals((string)($cfg['install_token']??''),(string)($_POST['install_token']??'')))$message='The one-time setup token is incorrect.';
      elseif(strlen($name)<2||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($password)<12||strlen($password)>128)$message='Enter a name, valid email, and a unique password of 12–128 characters.';
      else{$id=sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',random_int(0,65535),random_int(0,65535),random_int(0,65535),random_int(16384,20479),random_int(32768,49151),random_int(0,65535),random_int(0,65535),random_int(0,65535));$permissions=['quotes:review','claims:review','customers:view','customers:notes','tasks:view','progress:view','staff:message-admin','broadcast:send','audit:view','accounts:manage','permissions:manage'];$q=$pdo->prepare("INSERT INTO users(id,name,email,password_hash,role,permissions_json) VALUES(?,?,?,?,'admin',?)");$q->execute([$id,$name,$email,password_hash($password,PASSWORD_DEFAULT),json_encode($permissions)]);$done=true;$message='Administrator created. Open the portal, sign in, and enroll an authenticator before using the staff workspace.';}
    }
  } catch(Throwable $e) {
    $state=$e instanceof PDOException?(string)($e->errorInfo[0]??$e->getCode()):'non-pdo';
    $driver=$e instanceof PDOException?(string)($e->errorInfo[1]??''):'';
    error_log('Shindana setup failure: '.get_class($e).' state='.preg_replace('/[^A-Z0-9]/i','',$state).' driver='.preg_replace('/[^0-9]/','',$driver));
    $message='Database setup is incomplete. Import schema.sql and check config.php.';
  }
}
?><!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Set up Shindana</title><link rel="stylesheet" href="web.css"><main class="setup"><p class="eyebrow">SHINDANA INSURANCE</p><h1>Set up the administrator</h1><p><?=esc($message)?></p><?php if(!$done&&is_array($cfg)):?><form method="post"><label>One-time setup token<input name="install_token" type="password" required autocomplete="off"></label><label>Administrator name<input name="name" required maxlength="120" autocomplete="name"></label><label>Sign-in email<input name="email" required type="email" maxlength="254" autocomplete="email"></label><label>New password<input name="password" required type="password" minlength="12" maxlength="128" autocomplete="new-password"></label><button class="primary">Create administrator</button></form><?php endif?><p><a href="index.php">Open Shindana</a></p><small>Use this setup page once. It becomes read-only after the first administrator is created.</small></main></html>
