// TEMPORARY: four directions to choose from. After the pick, only one stays.
import Switcher from '../options/Switcher'
import Departures from '../options/Departures'
import Desk from '../options/Desk'
import MarketMap from '../options/MarketMap'
import Race from '../options/Race'

const Dashboard = () => (
  <Switcher
    accent="#FFD700"
    radius={10}
    options={{ Map: <MarketMap />, Desk: <Desk />, Race: <Race />, Board: <Departures /> }}
  />
)

export default Dashboard
