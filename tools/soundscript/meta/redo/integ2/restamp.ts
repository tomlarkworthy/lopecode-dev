// prints the ss-module stamp of a module block (bun restamp.ts <nb> <module>); blockOf/hashOf copied from ss-module.ts lines 24-32
import { readFileSync } from "fs";
import { createHash } from "crypto";
const blockOf = (html: string, id: string): string | null => {
  for (let at = html.indexOf("<script"), end = 0; at >= 0; at = html.indexOf("<script", end + 9)) {
    const tagEnd = html.indexOf(">", at);
    end = html.indexOf("</script>", tagEnd);
    if (html.slice(at, tagEnd).includes(` id="${id}"`)) return html.slice(tagEnd + 1, end);
  }
  return null;
};
const hashOf = (s: string | null) => (s == null ? "none" : createHash("sha1").update(s).digest("hex").slice(0, 12));
const [nb, name] = process.argv.slice(2); console.log(hashOf(blockOf(readFileSync(nb, "utf8"), name)));
