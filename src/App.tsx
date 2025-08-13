import Game from "./Game";

export default function App() {
  return (
    <div style={{ height: "100vh", width: "100vw", overflow: "hidden" }}>
      <Game />
      <div
        style={{
          position: "fixed",
          top: 10,
          left: 10,
          color: "#fff",
          fontFamily: "system-ui",
          background: "rgba(0,0,0,.35)",
          padding: "8px 10px",
          borderRadius: "8px",
        }}
      >

      </div>
    </div>
  );
}
