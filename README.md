# Servisaco Swap

Interfaz React + Vite para:

- Conectar wallet con RainbowKit (incluye Rainbow Wallet via WalletConnect).
- Iniciar sesion firmando un mensaje con la wallet.
- Guardar datos de conexion y login en `localStorage`.
- Comprar `SERVISACOTOKEN` (direccion `0x1dD3D8428FCAcA186EB220B9Bac3E98a7EBBE6bC`) usando swap en PancakeSwap V2 (BNB Chain) con dos opciones de entrada:
	- `BNB -> token`
	- `USDT -> token`

## Configuracion

1. Copia `.env.example` a `.env`.
2. Crea un Project ID en WalletConnect Cloud.
3. Define:

```env
VITE_WALLETCONNECT_PROJECT_ID=tu_project_id
```

## Scripts

```bash
npm run dev
npm run build
npm run preview
```

## Notas importantes

- Esta app asume que el token esta en BNB Chain y que existe liquidez en PancakeSwap V2 para el par `WBNB -> SERVISACOTOKEN`.
- Si eliges USDT, la app realiza `approve` automaticamente para permitir el swap (`USDT -> SERVISACOTOKEN`).
- El login es local (firma y almacenamiento en navegador). Si quieres autenticar en backend, debes verificar la firma del mensaje en servidor.
- Haz pruebas con montos pequenos primero.
