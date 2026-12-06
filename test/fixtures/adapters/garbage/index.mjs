process.stdin.resume();
process.stdin.on("end", () => {
  process.stderr.write("adapter is confused\n");
  process.stdout.write("not json\n");
});
