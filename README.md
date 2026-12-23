# Wet Line

A 3D open-wheel racing game that runs in the browser. Race alone, play a 1960s career, or press **Friends** to race up to eight people in one room.

Play it: https://a8dulaz1z.github.io/wet-line/

- `game.js`: physics, scenery, rivals and interface
- `career.js`: career mode
- `online.js`: rooms, lobby and the other players' cars
- `net.js`: connects the players of a room, directly with [PeerJS](https://peerjs.com) where the network allows it, otherwise through the public [EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker) and [HiveMQ](https://www.hivemq.com/mqtt/public-mqtt-broker/) message relays, encrypted with the room code
- `credits.txt`: sources and licences of the circuit data

There is nothing to build. Serve the folder with any web server.
