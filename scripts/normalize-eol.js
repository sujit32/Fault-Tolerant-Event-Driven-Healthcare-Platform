const { execFileSync } = require("child_process");
const fs = require("fs");

const TEXT_FILE =
  /(\.(sh|sql|json|js|yml|conf|properties|md|example)|Dockerfile|enabled_plugins|\.gitattributes|\.gitignore|\.dockerignore)$/;

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((file) => TEXT_FILE.test(file) && fs.existsSync(file));

const converted = files.filter((file) => {
  const content = fs.readFileSync(file, "utf8");
  if (!content.includes("\r\n")) {
    return false;
  }
  fs.writeFileSync(file, content.replace(/\r\n/g, "\n"));
  return true;
});

console.log(`${converted.length} of ${files.length} files converted to LF`);