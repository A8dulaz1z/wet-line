# Wet Line

A 3D open-wheel racing game that runs in the browser. Race alone, play a 1960s career, or press **Friends** to race up to eight people in one room.

Play it: https://a8dulaz1z.github.io/wet-line/

- `game.js`: physics, scenery, rivals and interface
- `career.js`: career mode
- `online.js`: rooms, lobby and the other players' cars
- `net.js`: connects the players of a room through the game's own room server
- `server/`: that room server, which runs on Cloudflare Workers
- `credits.txt`: sources and licences of the circuit data

There is nothing to build. Serve the folder with any web server.
