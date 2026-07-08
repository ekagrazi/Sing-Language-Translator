import { useCallback, useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import { Holistic } from '@mediapipe/holistic';

// Placeholder labels. You will need to replace this array with the actual
// labels that your Keras model was trained on!
const ACTIONS = ["hello", "thanks", "iloveyou", "yes", "no"];

export default function useOnDeviceInference() {
  const [status, setStatus] = useState('connecting');
  const [lastMessage, setLastMessage] = useState(null);

  const modelRef = useRef(null);
  const holisticRef = useRef(null);
  
  const keypointsRef = useRef([]);
  const sentenceRef = useRef([]);
  const lastPredictionRef = useRef("");

  useEffect(() => {
    let unmounted = false;

    const init = async () => {
      try {
        // 1. Load TFJS Model
        const model = await tf.loadLayersModel('/model/model.json');
        modelRef.current = model;

        // 2. Load MediaPipe Holistic
        const holistic = new Holistic({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`;
          }
        });

        holistic.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          smoothSegmentation: false,
          refineFaceLandmarks: false,
          minDetectionConfidence: 0.75,
          minTrackingConfidence: 0.75
        });

        holistic.onResults((results) => {
          if (unmounted) return;
          processResults(results);
        });

        holisticRef.current = holistic;
        setStatus('connected');
      } catch (err) {
        console.error("Initialization error:", err);
        setStatus('disconnected');
      }
    };

    init();

    return () => {
      unmounted = true;
      if (holisticRef.current) holisticRef.current.close();
      setStatus('disconnected');
    };
  }, []);

  const extractKeypoints = (results) => {
    // Left hand
    const lh = results.leftHandLandmarks 
      ? results.leftHandLandmarks.flatMap(res => [res.x, res.y, res.z]) 
      : new Array(21 * 3).fill(0);
    // Right hand
    const rh = results.rightHandLandmarks 
      ? results.rightHandLandmarks.flatMap(res => [res.x, res.y, res.z]) 
      : new Array(21 * 3).fill(0);
    return [...lh, ...rh];
  };

  const mergeAlphabetLetters = (sentence, actions) => {
    if (sentence.length < 2) return sentence;
    const last = sentence[sentence.length - 1];
    const secondLast = sentence[sentence.length - 2];
    
    const isLetter = (c) => c && c.length === 1 && /[a-zA-Z]/.test(c);
    const isSecondComposite = !actions.includes(secondLast) && !actions.map(a=>a.charAt(0).toUpperCase() + a.slice(1)).includes(secondLast);
    
    if (isLetter(last) && (isLetter(secondLast) || isSecondComposite)) {
        const merged = secondLast + last;
        sentence.pop();
        sentence.pop();
        sentence.push(merged.charAt(0).toUpperCase() + merged.slice(1));
    }
    return sentence;
  };

  const processResults = async (results) => {
    const keypoints = extractKeypoints(results);
    keypointsRef.current.push(keypoints);

    // Predict once we have 10 frames
    if (keypointsRef.current.length === 10) {
      if (modelRef.current) {
        // Create a 3D tensor: [batch_size, time_steps, features] -> [1, 10, 126]
        const tensor = tf.tensor([keypointsRef.current]);
        const predictionTensor = modelRef.current.predict(tensor);
        const predictionArray = await predictionTensor.data();
        
        const maxProb = Math.max(...predictionArray);
        const maxIndex = predictionArray.indexOf(maxProb);

        if (maxProb > 0.9) {
          const predictedWord = ACTIONS[maxIndex] || "";
          if (predictedWord !== lastPredictionRef.current) {
             sentenceRef.current.push(predictedWord);
             lastPredictionRef.current = predictedWord;
             
             // Capitalize first word
             if (sentenceRef.current.length > 0) {
               sentenceRef.current[0] = sentenceRef.current[0].charAt(0).toUpperCase() + sentenceRef.current[0].slice(1);
             }

             // Merge consecutive letters
             sentenceRef.current = mergeAlphabetLetters(sentenceRef.current, ACTIONS);

             // Keep sentence length manageable
             if (sentenceRef.current.length > 7) {
                 sentenceRef.current = sentenceRef.current.slice(-7);
             }
          }
        }
        
        // Emit data for UI
        setLastMessage({
          predicted_word: ACTIONS[maxIndex] || "",
          sentence: sentenceRef.current.join(" "),
          landmarks: {
             left_hand: results.leftHandLandmarks ? results.leftHandLandmarks.map(lm => [lm.x, lm.y, lm.z]) : null,
             right_hand: results.rightHandLandmarks ? results.rightHandLandmarks.map(lm => [lm.x, lm.y, lm.z]) : null,
          }
        });

        tensor.dispose();
        predictionTensor.dispose();
      }
      keypointsRef.current = [];
    }
  };

  const sendFrame = useCallback((base64Data) => {
    if (holisticRef.current && status === 'connected') {
       const img = new Image();
       img.onload = async () => {
           await holisticRef.current.send({image: img});
       };
       img.src = base64Data;
    }
  }, [status]);

  const sendCommand = useCallback(async (command) => {
    if (command === 'reset') {
       keypointsRef.current = [];
       sentenceRef.current = [];
       lastPredictionRef.current = "";
       setLastMessage({
          predicted_word: "",
          sentence: "",
          corrected_sentence: "",
          landmarks: { left_hand: null, right_hand: null }
       });
    } else if (command === 'correct') {
       if (sentenceRef.current.length > 0) {
           const text = sentenceRef.current.join(" ");
           try {
             const params = new URLSearchParams();
             params.append('language', 'en-US');
             params.append('text', text);
             const response = await fetch('https://api.languagetoolplus.com/v2/check', {
               method: 'POST',
               body: params,
               headers: {
                 'Content-Type': 'application/x-www-form-urlencoded'
               }
             });
             const data = await response.json();
             
             let correctedText = text;
             // Iterate backwards to safely replace substrings
             for (let i = data.matches.length - 1; i >= 0; i--) {
                const match = data.matches[i];
                if (match.replacements && match.replacements.length > 0) {
                   correctedText = correctedText.substring(0, match.offset) + 
                                   match.replacements[0].value + 
                                   correctedText.substring(match.offset + match.length);
                }
             }

             setLastMessage(prev => ({
                ...prev,
                sentence: text,
                corrected_sentence: correctedText
             }));
           } catch (err) {
             console.error("Grammar error", err);
           }
       }
    }
  }, []);

  const disconnect = useCallback(() => {
    if (holisticRef.current) holisticRef.current.close();
    setStatus('disconnected');
  }, []);

  return { status, lastMessage, sendFrame, sendCommand, disconnect };
}
