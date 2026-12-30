import {Component, type ReactNode} from 'react'
import {refreshWorker,version} from './install'

// Keep the recovery screen independent of account data, preferences and the board.
export class Recovery extends Component<{children:ReactNode},{failed:boolean,busy:boolean}>{
 state={failed:false,busy:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){
  if(!this.state.failed)return this.props.children
  return <main role="alert" className="accountLoading recoveryScreen">
   <strong>Knightly · {version}</strong>
   <h1>Something went wrong</h1>
   <p>Reload to try again. Saved games and settings will stay on this device. Unsaved moves may be lost.</p>
   <button className="smallBtn" disabled={this.state.busy} onClick={async()=>{
    this.setState({busy:true})
    try{await refreshWorker()}catch{}
    location.reload()
   }}>{this.state.busy?'Checking for updates…':'Reload Knightly'}</button>
  </main>
 }
}
