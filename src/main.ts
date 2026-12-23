import './style.css'
import { createGame } from './render/createGame'

const parent = document.querySelector<HTMLDivElement>('#game')
if (!parent) throw new Error('Falta el elemento #game en index.html')

// Safari ignora user-scalable=no; esto evita el zoom con dos dedos.
document.addEventListener('gesturestart', (event) => event.preventDefault())

createGame(parent)
