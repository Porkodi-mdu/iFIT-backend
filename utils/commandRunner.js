import { exec } from "child_process";

export const runCommand = (command) => {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout) => {
      if (error) {
        reject(error.message);
      } else {
        resolve(stdout.trim());
      }
    });
  });
};
