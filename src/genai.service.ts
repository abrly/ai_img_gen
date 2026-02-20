import { Injectable } from '@nestjs/common';
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v4 as uuid } from 'uuid';

@Injectable()
export class GenaiService {

  private bedrock = new BedrockRuntimeClient({
    region: 'us-east-1'
  });

  private s3 = new S3Client({
    region: 'us-east-1'
  });

  private bucketName = "image-bucket-studio";


   async generateImage(prompt: string): Promise<string> {
    try {
      if (!prompt || prompt.trim().length === 0) {
        throw new Error('Prompt is required');
      }

      // 1️⃣ Titan v2 payload (CORRECT)
      const payload = {
        textToImageParams: {
          text: prompt,
        },
        taskType: "TEXT_IMAGE",
        imageGenerationConfig: {
          cfgScale: 8,
          seed: 0,
          width: 1024,
          height: 1024,
          numberOfImages: 1,
        },
      };

      console.log('[LOG] Payload:', JSON.stringify(payload));

      // 2️⃣ Invoke Bedrock (IMPORTANT: Buffer body)
      const command = new InvokeModelCommand({
        modelId: "amazon.titan-image-generator-v2:0",
        contentType: "application/json",
        accept: "application/json",
        body: Buffer.from(JSON.stringify(payload)), 
      });

      console.log('[LOG] Calling Bedrock Titan v2...');
      const response = await this.bedrock.send(command);

      // 3️⃣ Decode response
      const responseText = new TextDecoder().decode(response.body);
      console.log('[LOG] Raw Bedrock response:', responseText);

      const responseJson = JSON.parse(responseText);

      // 4️⃣ Check for Bedrock error
      if (responseJson.error) {
        console.error('[BEDROCK ERROR]', responseJson.error);
        throw new Error(responseJson.error);
      }

      // 🔥 5️⃣ CORRECT FIELD FOR TITAN (NOT artifacts)
      if (!responseJson.images || responseJson.images.length === 0) {
        throw new Error(
          `[ERROR] No images returned from Bedrock: ${responseText}`
        );
      }

      console.log('[LOG] Images received:', responseJson.images.length);

      // 6️⃣ Titan returns PURE base64 (NO data URL)
      const base64Image = responseJson.images[0];
      const imageBuffer = Buffer.from(base64Image, 'base64');

      console.log('[LOG] Image buffer size:', imageBuffer.length);

      // 7️⃣ Upload to S3
      const fileKey = `images/${uuid()}.png`;
      console.log('[LOG] Uploading to S3:', fileKey);

      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: fileKey,
          Body: imageBuffer,
          ContentType: 'image/png',
        }),
      );

      console.log('[LOG] Upload successful');

      // 8️⃣ Generate signed URL
      const signedUrl = await getSignedUrl(
        this.s3,
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: fileKey,
        }),
        { expiresIn: 3600 },
      );

      console.log('[LOG] Signed URL:', signedUrl);

      return signedUrl;
    } catch (err) {
      console.error('[ERROR] generateImage failed:', err);
      throw err;
    }
}


  
}
