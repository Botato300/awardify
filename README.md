# Awardify
A platform that lets you create your own awards, configure categories, add nominees, collect votes, and reveal the winners.

It's designed for personal use and self-hosting. If it suits your needs, great, but if you're planning to use it on a very large scale, I wouldn't recommend it. There are some things missing. For example, when voting, users can vote as many times as they want simply by changing their cookies. There's no IP-based limit or anything like that.

## How to run
You need to have **NodeJS** and **pnpm** installed. Run these commands in your terminal:

1. Install dependencies:
```bash 
pnpm install --frozen-lockfile
```
2. Create the `.env` file and set the environment variables (copy the .env.example file).

3. Run the server:
```bash
pnpm dev
```

## How to create an account
For now, accounts are created using invitation links. Accounts are only required to create and manage awards. Users who vote do not need an account. 
Run this command in the console to get an invitation link:
```bash
pnpm invite:create
```
