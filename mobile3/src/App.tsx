import React, { useState, useEffect, useRef } from "react";
// @ts-ignore
import Quagga from "quagga";
import "./App.css";

const QuaggaScanner = ({ onScan, scanned }: { onScan: (data: string) => void, scanned: boolean }) => {
  const scannerRef = useRef<HTMLDivElement>(null);
  const [canScan, setCanScan] = useState(false);

  useEffect(() => {
    // delay 2.5s
    const timer = setTimeout(() => {
      setCanScan(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!scanned && scannerRef.current) {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        Quagga.init({
          inputStream: {
            name: "Live",
            type: "LiveStream",
            target: scannerRef.current,
            constraints: {
              facingMode: "environment"
            }
          },
          decoder: {
            readers: ["code_39_reader"] // target barcode format
          }
        }, (err: any) => {
          if (err) {
            console.error("Quagga initialization failed:", err);
            alert("Error: Camera access denied or not supported.");
            return;
          }
          Quagga.start();
        });

        Quagga.onDetected((result: any) => {
          if (result && result.codeResult && result.codeResult.code) {
             let cleanData = result.codeResult.code.replace(/\*/g, '').trim();
             const isValid = /^\d{8}$/.test(cleanData); // 8 digits
             if(isValid) {
                 setCanScan(prev => {
                    if (prev) {
                        onScan(cleanData);
                        return false;
                    }
                    return prev;
                 });
             }
          }
        });
      } else {
        alert("Camera is not supported on this browser (check HTTPS).");
      }
    }

    return () => {
      if(Quagga) {
        try { Quagga.stop(); } catch(e){}
      }
    };
  }, [scanned, onScan]);

  return (
    <div style={{width: '100%', height:'100%', position: 'relative'}}>
      <div ref={scannerRef} className="cameraContainer"></div>
      <div className="overlay">
        <div className="scanFrame" style={{ borderColor: canScan ? '#ff0000' : 'rgba(255,0,0,0.3)' }}></div>
        {!canScan && <div className="waitText">เล็งกรอบสีแดงไปยังบาร์โค้ด...</div>}
      </div>
    </div>
  );
};

export default function App() {
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [messengerName, setMessengerName] = useState<string>("");
  const [inputMode, setInputMode] = useState<'camera' | 'manual'>('camera');
  const [pendingBarcode, setPendingBarcode] = useState<string>("");
  const [scanned, setScanned] = useState(false);

  // use local backend via generic URL if testing locally
  const getApiUrl = () => {
    return window.location.hostname === 'localhost' 
      ? 'http://localhost:3000' 
      : `http://${window.location.hostname}:3000`; // Update this with prod link when deployed!
  };

  const sendToBackend = async (scannedResult: string) => {
    if (!messengerName.trim()) {
      alert("กรุณาใส่ชื่อ Messenger ก่อนยืนยัน (ช่องด้านบน)");
      return;
    }

    setLoading(true);
    try {
        const response = await fetch(`${getApiUrl()}/jobs/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: scannedResult, userId: messengerName }),
      });
      
      if (response.ok) {
        setResult(`${scannedResult} - ส่งข้อมูลสำเร็จ`);
        setPendingBarcode(""); 
        setScanned(false);
      } else {
        setResult(`${scannedResult} - ส่งข้อมูลไม่สำเร็จ`);
      }
    } catch (error) {
      setResult(`${scannedResult} - ส่งข้อมูลไม่สำเร็จ (เชื่อมต่อไม่ได้)`);
    } finally {
      setLoading(false);
    }
  };

  const handleBarCodeScanned = (data: string) => {
    setScanned(true); 
    setPendingBarcode(data);
    setResult(""); 
  };

  const onConfirm = () => {
    if (!pendingBarcode.trim()) {
      alert("ไม่มีข้อมูลบาร์โค้ดให้ส่ง");
      return;
    }
    setResult(`กำลังส่ง...`);
    sendToBackend(pendingBarcode.trim());
  };

  const onCancel = () => {
    setPendingBarcode("");
    setResult("");
    setScanned(false); 
  };

  return (
    <div className="safeArea">
      {/* Header */}
      <div className="header">
        <div className="headerText">
          {inputMode === 'camera' ? 'สแกนบาร์โค้ด' : 'กรอกเลขบาร์โค้ด'}
        </div>
      </div>

      <div className="content">
        <input
          className="messengerInput"
          placeholder="ชื่อ Messenger"
          value={messengerName}
          onChange={(e) => setMessengerName(e.target.value)}
        />

        {inputMode === 'camera' ? (
          <div className="cameraOuterContainer">
             {!scanned ? (
               <QuaggaScanner onScan={handleBarCodeScanned} scanned={scanned} />
             ) : (
                <div className="placeholderBox">
                  สแกนเรียบร้อยแล้ว
                </div>
             )}
          </div>
        ) : (
          <div className="manualWrapper">
            <div className="manualInputContainer">
              <input
                className="manualInput"
                placeholder="เช่น 4560983"
                value={pendingBarcode}
                onChange={(e) => setPendingBarcode(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="actionContainer">
           <div className="saleIdText">
             SaleID : {pendingBarcode || '.......................'}
           </div>
           
           <div className="buttonRow">
             <button className="actionBtn btnConfirm" onClick={onConfirm}>ยืนยัน</button>
             <button className="actionBtn btnCancel" onClick={onCancel}>ยกเลิก</button>
           </div>

           {loading && <div style={{ marginTop: 20, color: '#888' }}>กำลังโหลด...</div>}
           {result !== "" && (
             <div style={{ marginTop: 15, fontSize: 16, textAlign: "center", color: result.includes("ไม่สำเร็จ") || result.includes("❌") ? "red" : "green" }}>
               {result}
             </div>
           )}
        </div>
      </div>

      {/* Tabs */}
      <div className="bottomNav">
        <div 
          className="navItem"
          onClick={() => { setInputMode('camera'); setPendingBarcode(""); setScanned(false); setResult(""); }}
        >
          <span className={`navText ${inputMode === 'camera' ? 'navTextActive' : ''}`}>สแกนด้วยโทรศัพท์</span>
        </div>
        
        <div 
          className="navItem"
          onClick={() => { setInputMode('manual'); setPendingBarcode(""); setScanned(false); setResult(""); }}
        >
          <span className={`navText ${inputMode === 'manual' ? 'navTextActive' : ''}`}>ใส่เลขบาร์โค้ดเอง</span>
        </div>
      </div>
    </div>
  );
}
