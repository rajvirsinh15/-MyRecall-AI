"""Load a trusted dump into a fresh, isolated server database only."""
from pathlib import Path
import os
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from deploy import command, verify_backup


def main():
    if len(sys.argv) != 2:
        sys.exit("Pass the path to a trusted backup.")
    archive = Path(sys.argv[1]).resolve()
    if not archive.is_file() or archive.suffix != ".dump":
        sys.exit("Choose an existing .dump file.")
    os.chdir(root)
    args, env = command()
    running = subprocess.check_output(args + ["ps", "--services", "--status", "running"], env=env)
    if b"app" in running or b"gateway" in running:
        sys.exit("Recovery requires a new inactive installation.")
    subprocess.run(args + ["up","-d","--wait","db"],env=env,check=True)
    prefix = args + ["exec","-T","db"]
    check = prefix + ["psql","-U","postgres","-d","myrecall","-Atc",
                      "SELECT count(*) FROM pg_tables WHERE schemaname='public'"]
    if subprocess.check_output(check,env=env).strip() != b"0":
        sys.exit("Database is not empty. No restore performed.")
    verify_backup(args,env,archive)
    if input("Type RESTORE to populate the fresh database: ") != "RESTORE":
        sys.exit("Cancelled.")
    with archive.open("rb") as src:
        subprocess.run(prefix + ["pg_restore","-U","postgres","--role=recall_app",
                       "--no-owner","--no-comments","--no-acl","--single-transaction",
                       "--exit-on-error","-d","myrecall"],env=env,stdin=src,check=True)
    print("Restore complete. Review accounts and scheduled mail before opening access.")


if __name__ == "__main__":
    main()
