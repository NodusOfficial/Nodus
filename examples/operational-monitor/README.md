# Operational monitor sample data

These four CSV files are synthetic fixtures for the local Vishn operational monitor. They contain no customer data.

## Run

1. Keep the four CSV files together in this folder.
2. Open the deployed Vishn site over HTTPS and visit `/monitor`.
3. Choose **Connect data folder** and select this directory.
4. Grant read-only folder access.
5. Leave the page open. The monitor scans immediately and then at the selected interval.
6. Edit a CSV file and save it. The next scan compares the updated snapshot and shows newly detected, changed or no-longer-detected operations.

The sample deliberately contains an overdue invoice, a candidate duplicate invoice, an unallocated payment, an approaching contract renewal and an overdue commitment.

## Important

The sample is synthetic. The monitor only reads files; it does not write to them or to an accounting system. A finding disappearing from a later scan is not proof of resolution. This local monitor runs only while its page remains open.
