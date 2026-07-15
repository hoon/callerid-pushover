import mqtt from 'mqtt'

function main() {
  const mqttServerUri = process.env.MQTT_SERVER_URI
  const mqttUsername = process.env.MQTT_USERNAME
  const mqttPassword = process.env.MQTT_PASSWORD
  const mqttTopic = process.env.MQTT_TOPIC

  const pushoverApiUri = process.env.PUSHOVER_API_URI
  const pushoverToken = process.env.PUSHOVER_TOKEN
  const pushoverUser = process.env.PUSHOVER_USER

  console.log(`Starting callerid-pushover...`)

  if (
    [
      mqttServerUri,
      mqttUsername,
      mqttPassword,
      mqttTopic,
      pushoverApiUri,
      pushoverToken,
      pushoverUser,
    ].some((val) => !val)
  ) {
    console.error('A necessary configuration value is not defined.')
    process.exit()
  }
  const mqttClient = mqtt.connect(process.env.MQTT_SERVER_URI!, {
    username: mqttUsername!,
    password: mqttPassword!,
  })

  mqttClient.on('error', () => {
    process.exit(-1)
  })

  mqttClient.on('connect', () => {
    mqttClient.subscribe(mqttTopic!)
  })
  mqttClient.on('message', async (topic, msg) => {
    if (topic === mqttTopic) {
      /*
        Example message:
        {
          "type": "CALL_INCOMING",
          "class": "call",
          "accountaor": "sip:example_1@voip.example.com",
          "direction": "incoming",
          "peeruri": "sip:4162345678@192.168.254.254",
          "peerdisplayname": "+4162345678",
          "id": "<uuid>@192.168.254.254:5061",
          "remoteaudiodir": "sendrecv",
          "remotevideodir": "inactive",
          "audiodir": "sendrecv",
          "videodir": "inactive",
          "localaudiodir": "sendrecv",
          "localvideodir": "inactive",
          "param": "sip:4162345678@192.168.254.254"
        }
       */
      const cidObj = (() => {
        try {
          return JSON.parse(msg.toString())
        } catch (e) {
          console.error(`JSON parse failed on msg: ${msg.toString()}`)
        }
        return null
      })()

      if (cidObj === null) {
        return
      }

      if (!cidObj.type || cidObj.type !== 'CALL_INCOMING') {
        return
      }
      const numberRaw = cidObj.peeruri || 'Error'
      const displayNameRaw = cidObj.peerdisplayname || 'Error'
      const phoneNumberStr = numberRaw.split('@')[0].split(':')[1] || numberRaw

      console.log(
        `CALL_INCOMING: { num: ${phoneNumberStr}, name: ${displayNameRaw} }`,
      )

      const response = await fetch(pushoverApiUri!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: pushoverToken!,
          user: pushoverUser!,
          title: `🏠☎️ ${phoneNumberStr}`,
          message: `${displayNameRaw}`,
        }),
      })

      if (response.status !== 200) {
        const responseJson = await response.json()
        console.error(
          `Pushover API returned error: status code ${response.status}, ` +
            `error msg: ${JSON.stringify(responseJson, null, 2)}`,
        )
      }
    }
  })
}

main()
