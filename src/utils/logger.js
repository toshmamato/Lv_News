function log(message, data = "") {
  console.log(
    `[${new Date().toISOString()}] [INFO]`,
    message,
    data
  );
}

function error(message, err = "") {
  console.error(
    `[${new Date().toISOString()}] [ERROR]`,
    message,
    err
  );
}

module.exports = { log, error };
